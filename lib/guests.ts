import "server-only";
import { randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { z } from "zod";
import { site } from "@/content/site";
import { db, type GuestRow } from "@/lib/db";
import { confirmationEmail, type Confirmed } from "@/lib/confirmation";

export const newInviteToken = () => randomBytes(9).toString("base64url");

/** Invite codes are 12 url-safe characters; anything else is not worth a query. */
export async function guestByToken(token: unknown) {
  if (typeof token !== "string" || !/^[\w-]{8,32}$/.test(token)) return null;
  const [g] = await db()<GuestRow[]>`select * from guests where invite_token = ${token}`;
  return g ?? null;
}

/** "O'Brien-Smith" → "obriensmith": case, accents, spaces, hyphens and apostrophes don't matter. */
const squash = (s: string | null | undefined) =>
  (s ?? "").normalize("NFKD").toLowerCase().replace(/[^a-z]/g, "");

/** Every last name that opens this invitation: theirs, the last word of their name, their plus-one's. */
function lastNames(g: GuestRow, plusOne: string | null) {
  const last = (full: string | null) => full?.trim().split(/\s+/).pop() ?? "";
  const names = [g.last_name, last(g.name), last(plusOne)];
  // A hyphenated or two-part last name also opens with either half.
  for (const n of [g.last_name, plusOne?.trim().split(/\s+/).slice(1).join(" ")]) names.push(...(n ?? "").split(/[\s-]+/));
  return new Set(names.map(squash).filter((n) => n.length > 1));
}

/** The paper-invitation lookup: the 4-digit code plus any last name on that invitation. */
export async function guestByCode(code: unknown, lastName: unknown) {
  if (typeof code !== "string" || typeof lastName !== "string") return null;
  const pin = code.replace(/\D/g, "");
  const typed = squash(lastName);
  if (!/^\d{4}$/.test(pin) || typed.length < 2) return null;
  const [g] = await db()<(GuestRow & { plus_one_name: string | null })[]>`
    select g.*, r.plus_one_name from guests g left join rsvps r on r.guest_id = g.id where g.pin = ${pin}`;
  return g && lastNames(g, g.plus_one_name).has(typed) ? g : null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One guest typed in at /admin (Add guest / Edit). Blank strings mean "none". */
export const guestInput = z.object({
  first_name: z.string().trim().min(1, "Add a first name.").max(100),
  last_name: z.string().trim().max(100).default(""),
  phone: z.string().trim().max(40).default(""),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .default("")
    .refine((v) => !v || EMAIL.test(v), "That email doesn't look right."),
  /** How many people they may bring: 0 = just them, 1 = a plus-one, 2+ = e.g. a spouse and kid. */
  extra: z.coerce.number().int().min(0).max(site.maxPartySize - 1).default(0),
  /** Only meaningful with exactly one extra: whether that plus-one is coming. */
  plus_one: z.boolean().nullable().default(null),
  side: z.string().trim().max(40).default(""),
});

/** True when Postgres refused a second guest with the same name. */
export const isDuplicateName = (err: unknown) => (err as { code?: string })?.code === "23505";

/** What a guest's own invite page gets back about their invitation. */
export const publicGuest = (g: GuestRow) => ({
  name: g.name,
  first_name: g.first_name,
  email: g.email,
  party_size: g.party_size,
  phone: g.phone,
  plus_one_allowed: g.plus_one_allowed,
  plus_one: g.plus_one,
});

/** NEXT_PUBLIC_SITE_URL when set; otherwise the address the visitor actually used, so links match it. */
export function siteUrl(req?: Request) {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (req) return new URL(req.url).origin;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export const inviteUrl = (base: string, token: string) => `${base}/invite?i=${token}`;

/**
 * Email goes out from your own Gmail, using a Google "app password" (not your normal password).
 * Both settings must be present or the feature stays hidden.
 */
export const emailEnabled = () => Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** `testFor`: test mode is on, so this goes to the couple's test inbox instead of this address. */
export async function sendInviteEmail(to: string, guest: GuestRow, link: string, testFor?: string) {
  // Same card, same words, same order as the invitation page at /invite.
  const { names, invitation: inv } = site;
  const couple = `${names.first} & ${names.second}`;
  const dear = guest.first_name || guest.name;
  const seats = guest.party_size === 1 ? "We've saved a seat for you." : `We've saved ${guest.party_size} seats for your party.`;
  const reply = `Kindly reply ${site.rsvpDeadlineLabel.replace(/^By/, "by")}`;
  const text = [
    `Dear ${dear},`,
    "",
    couple,
    inv.request,
    "",
    inv.date,
    inv.time,
    inv.place,
    inv.city,
    "",
    inv.reception,
    "Formal attire · Adults only",
    "",
    seats,
    `${reply}:`,
    link,
  ].join("\n");
  // Times before Georgia: Georgia's numbers dip below the line, and the invite uses straight ones.
  const serif = "'Playfair Display','Times New Roman',Times,serif;font-variant-numeric:lining-nums;font-feature-settings:'lnum' 1";
  const sans = "'Hanken Grotesk','Helvetica Neue',Arial,sans-serif";
  const caps = `font-family:${sans};font-size:12px;letter-spacing:4px;text-transform:uppercase;color:#E3C77A`;
  const html = `<!doctype html><html><head><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital@0;1&family=Hanken+Grotesk:wght@500&display=swap" rel="stylesheet"></head>
<body style="margin:0;background:#0B1A33;color:#FAF6EC">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0B1A33" style="background:#0B1A33"><tr><td align="center" style="padding:36px 14px">
<p style="margin:0 0 22px;font-family:${serif};font-style:italic;font-size:22px;color:#E3C77A">Dear ${esc(dear)},</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0B1A33" style="max-width:520px;background:#0B1A33;border:1px solid #C9A54C"><tr><td style="padding:8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid rgba(201,165,76,.45)"><tr><td align="center" style="padding:46px 26px 42px">
<h1 style="margin:0;font-family:${serif};font-weight:400;font-size:52px;line-height:1.05;color:#E3C77A">${esc(names.first)}<br><i style="font-size:30px">&amp;</i><br>${esc(names.second)}</h1>
<div style="width:70px;height:1px;background:#C9A54C;margin:26px auto"></div>
<p style="margin:0 auto;max-width:330px;font-family:${serif};font-style:italic;font-size:19px;line-height:1.45;color:#FAF6EC">${esc(inv.request)}</p>
<p style="margin:24px 0 0;font-family:${serif};font-size:21px;line-height:1.4;color:#FAF6EC">${esc(inv.date)}<br>${esc(inv.time)}</p>
<p style="margin:20px 0 0;line-height:2;${caps}">${esc(inv.place)}<br>${esc(inv.city)}</p>
<p style="margin:20px 0 0;font-family:${serif};font-style:italic;font-size:18px;color:#FAF6EC">${esc(inv.reception)}</p>
<p style="margin:24px 0 0;${caps};font-size:11px;color:#C9A54C">Formal attire &middot; Adults only</p>
</td></tr></table></td></tr></table>
<p style="margin:28px 0 0;font-family:${sans};font-size:15px;color:rgba(250,246,236,.8)">${esc(seats)}</p>
<p style="margin:18px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#D9BC74;color:#0B1A33;text-decoration:none;padding:15px 34px;font-family:${sans};font-weight:bold;font-size:12px;letter-spacing:3px;text-transform:uppercase">RSVP</a></p>
<p style="margin:16px 0 0;${caps};font-size:11px;color:rgba(250,246,236,.7)">${esc(reply)}</p>
</td></tr></table></body></html>`;

  await send(to, `You're invited: ${couple}`, text, html, testFor);
}

/** Sends from the couple's Gmail. `testFor` marks a test-mode copy with who it would have gone to. */
async function send(to: string, subject: string, text: string, html: string, testFor?: string) {
  const user = process.env.GMAIL_USER!;
  const mail = nodemailer.createTransport({
    service: "gmail",
    // Google shows app passwords with spaces ("abcd efgh ijkl mnop"); either form works.
    auth: { user, pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s/g, "") },
  });
  await mail.sendMail({
    from: { name: `${site.names.first} & ${site.names.second}`, address: user },
    to,
    subject: testFor ? `[TEST] ${subject} (would have gone to ${testFor})` : subject,
    text,
    html,
  });
}

/** Sends the confirmation (see lib/confirmation.ts) after every save, so a changed reply gets a fresh copy. */
export async function sendConfirmationEmail(
  to: string,
  r: Confirmed,
  link: string,
  changed: boolean,
  opts: { firstName?: string | null; testFor?: string; website?: string } = {},
) {
  const { subject, text, html } = confirmationEmail(r, link, changed, opts);
  await send(to, subject, text, html, opts.testFor);
}
