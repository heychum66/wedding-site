import { db, type GuestRow } from "@/lib/db";
import { clientIp, rateLimited } from "@/lib/rsvp";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The last 10 digits, so "(724) 555-0100", "724.555.0100" and "+1 724 555 0100" all match. */
const digits = (s: string) => s.replace(/\D/g, "").slice(-10);
const squash = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/**
 * "Find my invitation": the phone number or email on the guest list, plus the last name.
 * Both have to match, so knowing someone's name alone won't open their invitation.
 * Answers with the invitation's path; the reply itself always happens there.
 */
export async function POST(req: Request) {
  let body: { contact?: unknown; last?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "That didn't go through. Try again." }, 400);
  }
  const contact = typeof body.contact === "string" ? body.contact.trim().slice(0, 200) : "";
  const last = typeof body.last === "string" ? squash(body.last.slice(0, 100)) : "";
  const isEmail = contact.includes("@");
  const phone = digits(contact);
  if (!last || (!isEmail && phone.length < 10)) {
    return json({ error: "Add your last name and the phone number or email we have for you." }, 400);
  }
  if (await rateLimited(clientIp(req))) {
    return json({ error: "Too many tries. Give it a few minutes and try again." }, 429);
  }
  const rows = isEmail
    ? await db()<GuestRow[]>`select * from guests where lower(email) = ${contact.toLowerCase()}`
    : await db()<GuestRow[]>`select * from guests where right(regexp_replace(coalesce(phone, ''), '\\D', '', 'g'), 10) = ${phone}`;
  const guest = rows.find((g) => {
    const lastName = squash(g.last_name || g.name.split(/\s+/).slice(-1)[0] || "");
    return lastName && lastName === last;
  });
  if (!guest) {
    return json(
      { error: "We couldn't find an invitation with those details. Check the spelling, or reach out to Evan & Remy." },
      404,
    );
  }
  return json({ invite: `/invite?i=${guest.invite_token}` });
}
