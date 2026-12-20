import "server-only";
// Saving a reply: shared by the guest's own form (/api/rsvp) and a reply card typed in at /admin.
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { db, type GuestRow, type RsvpRow } from "@/lib/db";
import { emailEnabled, inviteUrl, sendConfirmationEmail, siteUrl } from "@/lib/guests";
import type { RsvpInput } from "@/lib/rsvp";
import { getSettings } from "@/lib/settings";
import { logToSheet, sheetEvent } from "@/lib/sheet";

/** Saves the one reply that belongs to an invitation: a new row the first time, the same row after. */
export async function saveForGuest(guest: GuestRow, r: RsvpInput) {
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
  if (r.email) await db()`update guests set email = ${r.email} where id = ${guest.id}`;
  // Their answer is the final word on the plus-one, so the guest list follows it.
  if (guest.plus_one_allowed) {
    await db()`update guests set plus_one = ${r.attending && r.party_size > 1} where id = ${guest.id}`;
  }
  return row;
}

/**
 * Runs a save and copies the result to the Google Sheet. If the database fails, the reply
 * still goes to the sheet (marked not saved) before the guest sees the error, so it isn't lost.
 */
export async function saveAndLog<T extends RsvpRow>(action: string, data: RsvpInput, guest: GuestRow | null, save: () => Promise<T | undefined>) {
  let row: T | undefined;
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
export function confirm(req: Request, row: RsvpRow, guest: GuestRow | null, changed: boolean) {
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
        seats: guest?.party_size,
        testFor: s.test_mode ? row.email! : undefined,
      });
    } catch (err) {
      console.error("confirmation email failed", err);
    }
  });
}

/** A reply saved for an invite is "changed" when the row already existed. */
export const wasChanged = (row: RsvpRow) => row.updated_at.getTime() - row.created_at.getTime() > 1000;
