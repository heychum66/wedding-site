import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { guestByToken } from "@/lib/guests";
import { confirm, saveAndLog, saveForGuest, wasChanged } from "@/lib/replies";
import { publicReply, recordedReplySchema } from "@/lib/rsvp";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * A mailed-back reply card, typed in at /admin. Saved like a guest's own reply (one per
 * invitation, seat count enforced, copied to the sheet) but the email is optional and the
 * RSVP deadline doesn't apply. A confirmation goes out only if the card had an email.
 */
export async function POST(req: Request) {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) return json({ error: "Unauthorized" }, 401);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "That didn't go through. Try again." }, 400);
  }
  const parsed = recordedReplySchema.safeParse(body);
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Check the form and try again." }, 400);
  const data = parsed.data;
  const guest = await guestByToken(data.invite);
  if (!guest) return json({ error: "That guest wasn't found. Reload the guest list and try again." }, 404);
  if (data.party_size > guest.party_size) {
    return json({ error: `This invitation has ${guest.party_size === 1 ? "1 seat" : `${guest.party_size} seats`}.` }, 400);
  }
  const row = await saveAndLog("Reply card", data, guest, () => saveForGuest(guest, data));
  confirm(req, row!, guest, wasChanged(row!));
  return json({ reply: publicReply(row!) });
}
