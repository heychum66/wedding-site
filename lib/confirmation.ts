// The "We got your RSVP" email, built without sending, so it can be previewed and tested.
import { site } from "@/content/site";
import type { RsvpRow } from "@/lib/db";
import { people } from "@/lib/party";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Escaped, with the last two words glued so a phone never leaves one word alone on a line. */
const tidy = (s: string) => esc(s).replace(/ (\S+)$/, "&nbsp;$1");
/** Escaped, with every space unbreakable: a short phrase that should never split. */
const keep = (s: string) => esc(s).replace(/ /g, "&nbsp;");

export type Confirmed = Pick<RsvpRow, "name" | "attending" | "party_size" | "meal" | "allergies" | "party" | "song" | "note">;

/**
 * "We got your RSVP": what they told us, in the invitation's colors. Sent after every save, so
 * a changed reply gets a fresh copy. `link` is where they can change it (their invite link).
 */
export function confirmationEmail(
  r: Confirmed,
  link: string,
  changed: boolean,
  opts: { firstName?: string | null; website?: string; seats?: number } = {},
) {
  const { names, invitation: inv, reception } = site;
  // The guest list knows the real first name ("Uncle Jimmy"); otherwise the first word they typed.
  const first = opts.firstName || r.name.split(/\s+/)[0];
  const ps = people({ ...r, party: r.party ?? [] });
  const lines: [string, string][] = r.attending
    ? ps.map((p) => [p.label, [p.meal, p.allergies && `Allergies: ${p.allergies}`].filter(Boolean).join(" · ")])
    : [];
  // "2 of 3 seats filled", so the party size is never in doubt. Only for invitations with more than one seat.
  const filled = r.attending && opts.seats && opts.seats > 1 ? `${r.party_size} of ${opts.seats} seats filled` : "";
  const deadline = site.rsvpDeadlineLabel.replace(/^By/, "by");
  const headline = r.attending ? "You're on the list" : "We'll miss you";
  // Two short lines, each one thought, so neither wraps on a phone.
  const thanks = r.attending ? `Thank you, ${first}!` : `Thank you, ${first}.`;
  const after = r.attending ? "We can't wait to celebrate with you." : "We'll raise a glass for you.";
  const intro = `${thanks} ${after}`;
  const text = [
    headline,
    "",
    intro,
    "",
    ...(r.attending
      ? [
          ...(filled ? [filled, ""] : []),
          ...lines.map(([who, what]) => `${who}: ${what}`),
          "",
          `${inv.date}`,
          `${site.ceremony.time} Mass at ${site.ceremony.name}, ${site.ceremony.street}, ${site.ceremony.city}`,
          `Reception to follow at ${reception.name}, ${reception.street}, ${reception.city}`,
          "Formal attire · Adults only",
          "",
        ]
      : []),
    `Need to change something? You can update your reply ${deadline}:`,
    link,
    ...(opts.website ? ["", "Parking, attire and the registry:", opts.website] : []),
  ].join("\n");

  const serif = "'Playfair Display','Times New Roman',Times,serif;font-variant-numeric:lining-nums;font-feature-settings:'lnum' 1";
  const sans = "'Hanken Grotesk','Helvetica Neue',Arial,sans-serif";
  const caps = `font-family:${sans};font-size:10px;letter-spacing:2px;line-height:1.8;text-transform:uppercase;color:#C9A54C`;
  // Fixed lines never wrap; text a guest typed (names, allergies) still may if it is very long.
  const one = "white-space:nowrap";
  const rows = (r.attending ? ps : [])
    .map(
      (p) => `<tr><td style="padding:12px 0;border-top:1px solid rgba(201,165,76,.3);text-align:left">
<div style="${caps}">${esc(p.label)}</div><div style="margin-top:4px;font-family:${serif};font-size:18px;line-height:1.35;color:#FAF6EC">${keep(p.meal ?? "")}</div>${
        p.allergies
          ? `<div style="margin-top:2px;font-family:${serif};font-style:italic;font-size:15px;line-height:1.4;color:rgba(250,246,236,.75)">Allergies: ${tidy(p.allergies)}</div>`
          : ""
      }</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><head><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital@0;1&family=Hanken+Grotesk:wght@500&display=swap" rel="stylesheet"></head>
<body style="margin:0;background:#0B1A33;color:#FAF6EC">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0B1A33" style="background:#0B1A33"><tr><td align="center" style="padding:28px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0B1A33" style="max-width:520px;background:#0B1A33;border:1px solid #C9A54C"><tr><td style="padding:6px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid rgba(201,165,76,.45)"><tr><td align="center" style="padding:34px 12px 30px">
<p style="margin:0;${caps};${one}">${esc(names.first)} &amp; ${esc(names.second)}${changed ? " &middot; Reply updated" : ""}</p>
<h1 style="margin:16px 0 0;font-family:${serif};font-weight:400;font-size:30px;line-height:1.2;color:#E3C77A;${one}">${headline}</h1>
<div style="width:70px;height:1px;background:#C9A54C;margin:20px auto"></div>
<p style="margin:0;font-family:${serif};font-style:italic;font-size:16px;line-height:1.6;color:#FAF6EC">${esc(thanks)}<br><span style="${one}">${esc(after)}</span></p>
${filled ? `<p style="margin:24px 0 0;${caps};font-size:11px;color:#E3C77A;${one}">${filled}</p>` : ""}
${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:380px;margin:${filled ? 10 : 24}px auto 0">${rows}</table>` : ""}
${
  r.attending
    ? `<p style="margin:26px 0 0;font-family:${serif};font-size:17px;line-height:1.5;color:#FAF6EC"><span style="${one}">${esc(inv.date)}</span><br>${esc(site.ceremony.time)}</p>
<p style="margin:14px 0 0;${caps};line-height:2;color:#E3C77A"><span style="${one}">${esc(site.ceremony.name)}</span><br><span style="${one}">then ${esc(reception.name)}</span></p>
<p style="margin:14px 0 0;${caps};${one}">Formal attire &middot; Adults only</p>`
    : ""
}
</td></tr></table></td></tr></table>
<p style="margin:26px 0 0"><a href="${esc(link)}" style="display:inline-block;border:1px solid #D9BC74;color:#E3C77A;text-decoration:none;padding:14px 22px;font-family:${sans};font-weight:bold;font-size:12px;letter-spacing:2px;text-transform:uppercase;${one}">Change my reply</a></p>
<p style="margin:14px 0 0;font-family:${sans};font-size:13px;color:rgba(250,246,236,.65);${one}">You can update it ${esc(deadline)}.</p>
${
  opts.website
    ? `<p style="margin:30px 0 0;font-family:${sans};font-size:14px;color:rgba(250,246,236,.8);${one}">Parking, attire and the registry:</p>
<p style="margin:12px 0 0"><a href="${esc(opts.website)}" style="display:inline-block;background:#D9BC74;color:#0B1A33;text-decoration:none;padding:14px 22px;font-family:${sans};font-weight:bold;font-size:12px;letter-spacing:2px;text-transform:uppercase;${one}">Visit our wedding website</a></p>`
    : ""
}
</td></tr></table></body></html>`;

  const subject = changed ? `Your RSVP is updated: ${names.first} & ${names.second}` : `We got your RSVP: ${names.first} & ${names.second}`;
  return { subject, text, html };
}
