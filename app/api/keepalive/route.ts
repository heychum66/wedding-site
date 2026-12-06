import { connection } from "next/server";
import { db } from "@/lib/db";

/**
 * Hit once a day by the Vercel cron in vercel.json. Supabase's free plan pauses a project after
 * a week without activity, which would take the RSVP form down; a tiny query keeps it awake.
 */
export async function GET(req: Request) {
  await connection(); // always run at request time, never at build
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  await db()`select 1`;
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
