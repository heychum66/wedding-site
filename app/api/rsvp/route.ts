import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db, type GuestRow, type RsvpRow } from "@/lib/db";
import { after } from "next/server";
import { emailEnabled, guestByToken, inviteUrl, publicGuest, sendConfirmationEmail, siteUrl } from "@/lib/guests";
import { getSettings } from "@/lib/settings";
import { logToSheet, sheetEvent } from "@/lib/sheet";
import {
  RSVP_COOKIE,
  RSVP_COOKIE_MAX_AGE,
  clientIp,
  publicReply,
  rateLimited,
  rsvpClosed,
  rsvpSchema,
  type RsvpInput,
} from "@/lib/rsvp";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function currentToken() {
  return (await cookies()).get(RSVP_COOKIE)?.value;
}

async function setToken(token: string) {
  (await cookies()).set(RSVP_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: RSVP_COOKIE_MAX_AGE,
  });
}

/**
 * The guest's own reply, if their browser has one. With ?i=<invite code> it also returns
 * the invitation, and the reply saved for it from any device.
 */
export async function GET(req: Request) {
  const guest = await guestByToken(new URL(req.url).searchParams.get("i"));
  if (guest) {
    const [row] = await db()<RsvpRow[]>`select * from rsvps where guest_id = ${guest.id}`;
    return json({
      reply: row ? publicReply(row) : null,
      closed: rsvpClosed(),
      guest: publicGuest(guest),
      email: emailEnabled(),
    });
  }
  const token = await currentToken();
  if (!token) return json({ reply: null, closed: rsvpClosed(), email: emailEnabled() });
  const [row] = await db()<RsvpRow[]>`select * from rsvps where edit_token = ${token}`;
  return json({ reply: row ? publicReply(row) : null, closed: rsvpClosed(), email: emailEnabled() });
}

async function parse(req: Request) {
  if (rsvpClosed()) return { error: json({ error: "RSVPs are closed. Reach out to us directly." }, 403) };
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { error: json({ error: "That didn't go through. Try again." }, 400) };
  }
  const parsed = rsvpSchema.safeParse(body);
  if (!parsed.success) {
    return { error: json({ error: parsed.error.issues[0]?.message ?? "Check the form and try again." }, 400) };
  }
  if (await rateLimited(clientIp(req))) {
    return { error: json({ error: "Too many tries. Give it a few minutes and try again." }, 429) };
  }
  let guest: GuestRow | null = null;
  if (parsed.data.invite) {
    guest = await guestByToken(parsed.data.invite);
    if (!guest) return { error: json({ error: "That invite link doesn't look right. Check the link we sent you." }, 404) };
    if (parsed.data.party_size > guest.party_size) {
      const seats = guest.party_size === 1 ? "1 seat" : `${guest.party_size} seats`;
      return { error: json({ error: `Your invitation has ${seats}. Reach out to us if that's not right.` }, 400) };
    }
  }
  return { data: parsed.data, guest };
}

/** Saves the one reply that belongs to an invitation: a new row the first time, the same row after. */
async function saveForGuest(guest: GuestRow, r: RsvpInput) {
  const token = randomBytes(24).toString("base64url");
  const [row] = await db()<(RsvpRow & { edit_token: string })[]>`
    insert into rsvps (edit_token, guest_id, name, email, attending, party_size, meal, allergies, party, song, note, plus_one_name,
                       phone, address_street, address_city, address_state, address_zip)
    values (${token}, ${guest.id}, ${r.name}, ${r.email}, ${r.attending}, ${r.party_size}, ${r.meal}, ${r.allergies}, ${db().json(r.party)}, ${r.song}, ${r.note},
            ${r.plus_one_name}, ${r.phone}, ${r.address_street}, ${r.address_city}, ${r.address_state}, ${r.address_zip})
    on conflict (guest_id) do update set
      name = excluded.name, email = excluded.email, attending = excluded.attending, party_size = excluded.party_size,
      meal = excluded.meal, allergies = excluded.allergies, party = excluded.party, song = excluded.song, note = excluded.note, plus_one_name = excluded.plus_one_name,
      phone = excluded.phone,
      address_street = excluded.address_street, address_city = excluded.address_city,
      address_state = excluded.address_state, address_zip = excluded.address_zip,
      updated_at = now()
    returning *`;
  // The email they confirmed with becomes the one on file for them.
  await db()`update guests set email = ${r.email} where id = ${guest.id}`;
  // Their answer is the final word on the plus-one, so the guest list follows it.
  if (guest.plus_one_allowed) {
    await db()`update guests set plus_one = ${r.attending && r.party_size > 1} where id = ${guest.id}`;
  }
  await setToken(row.edit_token);
  return row;
}

/**
 * Runs a save and copies the result to the Google Sheet. If the database fails, the reply
 * still goes to the sheet (marked not saved) before the guest sees the error, so it isn't lost.
 */
async function saveAndLog(action: string, data: RsvpInput, guest: GuestRow | null, save: () => Promise<RsvpRow | undefined>) {
  let row: RsvpRow | undefined;
  try {
    row = await save();
  } catch (err) {
    logToSheet([sheetEvent(action, data, guest, "NOT SAVED ON SITE (database error)")]);
    throw err;
  }
  if (row) logToSheet([sheetEvent(action, row, guest)]);
  return row;
}

/**
 * Emails the guest what they told us, after the response is sent. In test mode it goes to the
 * couple's test inbox instead. A failure is logged and never undoes the saved reply.
 */
function confirm(req: Request, row: RsvpRow, guest: GuestRow | null, changed: boolean) {
  if (!emailEnabled() || !row.email) return;
  const website = siteUrl(req);
  const link = guest ? inviteUrl(website, guest.invite_token) : `${website}/rsvp`;
  after(async () => {
    try {
      const s = await getSettings();
      if (s.test_mode && !s.test_email) return;
      const to = s.test_mode ? s.test_email! : row.email!;
      await sendConfirmationEmail(to, row, link, changed, {
        firstName: guest?.first_name,
        website,
        testFor: s.test_mode ? row.email! : undefined,
      });
    } catch (err) {
      console.error("confirmation email failed", err);
    }
  });
}

/** A reply saved for an invite is "changed" when the row already existed. */
const wasChanged = (row: RsvpRow) => row.updated_at.getTime() - row.created_at.getTime() > 1000;

export async function POST(req: Request) {
  const { data, guest, error } = await parse(req);
  if (error) return error;
  // Bots fill in every field. Pretend it worked and store nothing.
  if (data.website) return json({ reply: publicReplyFrom(data) }, 201);
  if (guest) {
    const row = await saveAndLog("Invite reply", data, guest, () => saveForGuest(guest, data));
    confirm(req, row!, guest, wasChanged(row!));
    return json({ reply: publicReply(row!) }, 201);
  }

  const r = data;
  const token = randomBytes(24).toString("base64url");
  const row = await saveAndLog("New reply", data, null, async () => {
    const [row] = await db()<RsvpRow[]>`
      insert into rsvps (edit_token, name, email, attending, party_size, meal, allergies, party, song, note, plus_one_name,
                         phone, address_street, address_city, address_state, address_zip)
      values (${token}, ${r.name}, ${r.email}, ${r.attending}, ${r.party_size}, ${r.meal}, ${r.allergies}, ${db().json(r.party)}, ${r.song}, ${r.note},
              ${r.plus_one_name}, ${r.phone}, ${r.address_street}, ${r.address_city}, ${r.address_state}, ${r.address_zip})
      returning *`;
    return row;
  });
  await setToken(token);
  confirm(req, row!, null, false);
  return json({ reply: publicReply(row!), edit_token: token }, 201);
}

export async function PUT(req: Request) {
  const token = await currentToken();
  const { data, guest, error } = await parse(req);
  if (error) return error;
  if (data.website) return json({ reply: publicReplyFrom(data) });
  if (guest) {
    const row = await saveAndLog("Invite reply", data, guest, () => saveForGuest(guest, data));
    confirm(req, row!, guest, wasChanged(row!));
    return json({ reply: publicReply(row!) });
  }
  if (!token) return json({ error: "We couldn't find your earlier reply. Send a new one." }, 404);

  const r = data;
  const row = await saveAndLog("Changed reply", data, null, async () => {
    const [row] = await db()<RsvpRow[]>`
      update rsvps set
        name = ${r.name}, email = ${r.email}, attending = ${r.attending}, party_size = ${r.party_size}, meal = ${r.meal},
        allergies = ${r.allergies}, party = ${db().json(r.party)}, plus_one_name = ${r.plus_one_name}, song = ${r.song}, note = ${r.note}, phone = ${r.phone},
        address_street = ${r.address_street}, address_city = ${r.address_city},
        address_state = ${r.address_state}, address_zip = ${r.address_zip},
        updated_at = now()
      where edit_token = ${token}
      returning *`;
    return row;
  });
  if (!row) return json({ error: "We couldn't find your earlier reply. Send a new one." }, 404);
  await setToken(token); // refresh the one-year expiry
  confirm(req, row, null, true);
  return json({ reply: publicReply(row) });
}

function publicReplyFrom(r: RsvpInput) {
  return publicReply({ ...r, id: "", guest_id: null, created_at: new Date(), updated_at: new Date() });
}
