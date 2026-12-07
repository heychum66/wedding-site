import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { db, type GuestRow } from "@/lib/db";
import { emailEnabled, inviteUrl, sendInviteEmail, siteUrl } from "@/lib/guests";
import { getSettings } from "@/lib/settings";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Emails a guest their invitation (in test mode, to the couple's test inbox instead). */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/guests/[id]/email">) {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!emailEnabled()) return Response.json({ error: "Email isn't set up for the site yet." }, { status: 400 });
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "Not found" }, { status: 404 });
  const [guest] = await db()<GuestRow[]>`select * from guests where id = ${id}`;
  if (!guest) return Response.json({ error: "Not found" }, { status: 404 });
  const s = await getSettings();
  if (s.test_mode && !s.test_email) {
    return Response.json({ error: "Add your email in the Test mode tab first." }, { status: 400 });
  }
  if (!guest.email) return Response.json({ error: `Add an email for ${guest.name} first.` }, { status: 400 });
  const to = s.test_mode ? s.test_email! : guest.email;
  try {
    await sendInviteEmail(to, guest, inviteUrl(siteUrl(req), guest.invite_token), s.test_mode ? guest.email : undefined);
  } catch (err) {
    console.error("invite email failed", err);
    return Response.json({ error: "That email didn't send. Try again in a minute." }, { status: 502 });
  }
  // A test email didn't reach the guest, so it doesn't count as invited.
  if (s.test_mode) return Response.json({ emailed_at: null, to: "you" });
  const [row] = await db()<{ emailed_at: Date }[]>`update guests set emailed_at = now() where id = ${id} returning emailed_at`;
  return Response.json({ emailed_at: row.emailed_at.toISOString(), to: guest.email });
}
