import "server-only";
import { after } from "next/server";
import type { GuestRow, RsvpRow } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { companionNames, dinnerSummary } from "@/lib/party";

// Copies every RSVP to a Google Sheet through a small Apps Script web app (see
// scripts/google-sheet.gs). It is a second record that doesn't depend on the database:
// a reply the database failed to save still lands in the sheet, marked as such.

export type SheetEvent = {
  action: string;
  status: string;
  reply_id: string;
  name: string;
  attending: string;
  party_size: number | string;
  plus_one_name: string;
  meal: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  song: string;
  note: string;
  invited_as: string;
  side: string;
};

type ReplyFields = Pick<
  RsvpRow,
  | "name" | "email" | "attending" | "party_size" | "plus_one_name" | "meal" | "allergies" | "party" | "phone" | "song" | "note"
  | "address_street" | "address_city" | "address_state" | "address_zip"
>;

export const sheetEnabled = () => Boolean(process.env.SHEET_WEBHOOK_URL && process.env.SHEET_WEBHOOK_TOKEN);

export function sheetEvent(
  action: string,
  r: ReplyFields & { id?: string },
  guest?: Pick<GuestRow, "name" | "side"> | null,
  status = "Saved",
): SheetEvent {
  return {
    action,
    status,
    reply_id: r.id ?? "",
    name: r.name,
    attending: r.attending ? "Yes" : "No",
    party_size: r.attending ? r.party_size : "",
    plus_one_name: companionNames(r) || (r.plus_one_name ?? ""),
    // Each person's dinner and allergies share the Dinner cell, so the deployed sheet script needs no new column.
    meal: dinnerSummary(r),
    // Email shares the Phone cell, so the deployed sheet script needs no new column.
    phone: [r.phone, r.email].filter(Boolean).join(" · "),
    street: r.address_street ?? "",
    city: r.address_city ?? "",
    state: r.address_state ?? "",
    zip: r.address_zip ?? "",
    song: r.song ?? "",
    note: r.note ?? "",
    invited_as: guest?.name ?? "",
    side: guest?.side ?? "",
  };
}

/** Sends events to the sheet. Returns how many rows the sheet says it wrote, or throws. */
export async function sendToSheet(events: SheetEvent[]) {
  const url = process.env.SHEET_WEBHOOK_URL, token = process.env.SHEET_WEBHOOK_TOKEN;
  if (!url || !token) throw new Error("The Google Sheet isn't connected yet.");
  // Apps Script answers a POST with a redirect to the result, which fetch follows as a GET.
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ token, events }),
    signal: AbortSignal.timeout(20_000),
  });
  const d = (await res.json().catch(() => null)) as { ok?: boolean; written?: number; error?: string } | null;
  if (!res.ok || !d?.ok) throw new Error(d?.error ?? `Google Sheet answered ${res.status}`);
  return d.written ?? events.length;
}

/** Logs after the response is sent, so a slow or broken sheet never holds up a guest. */
export function logToSheet(events: SheetEvent[]) {
  if (!sheetEnabled() || !events.length) return;
  after(async () => {
    try {
      // Replies made while test mode is on are labelled, so they're easy to spot and clear later.
      const test = await getSettings().then((s) => s.test_mode).catch(() => false);
      // The label goes on the action: the sheet script reads the status to update or remove rows.
      await sendToSheet(test ? events.map((e) => ({ ...e, action: `TEST MODE · ${e.action}` })) : events);
    } catch (err) {
      console.error("google sheet log failed", err, JSON.stringify(events));
    }
  });
}
