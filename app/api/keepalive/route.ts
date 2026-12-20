import { connection } from "next/server";
import { db } from "@/lib/db";

/**
 * Hit once a day by the Vercel cron in vercel.json, and every 2 days by .github/workflows/keepalive.yml as a backup. Supabase's free plan pauses a project after
 * a week without activity, which would take the RSVP form down; a tiny query keeps it awake.
 */
export async function GET(req: Request) {
  await connection(); // always run at request time, never at build
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  // A real write (not just `select 1`) so Supabase counts it as activity, and a visible record of each run.
  const ua = req.headers.get("user-agent") ?? "";
  const source = ua.startsWith("vercel-cron") ? "vercel-cron" : new URL(req.url).searchParams.get("from") === "github" ? "github" : "manual";
  await db()`
    insert into keepalive (source) values (${source})
    on conflict (source) do update set pinged_at = now(), count = keepalive.count + 1`;
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
