// Everyone in a reply, one entry per seat: the person who replied, then whoever is with them.
// Shared by the server (sheet, CSV) and the admin page, so it stays free of server-only code.

export type Companion = { name: string | null; meal: string | null; allergies: string | null };

type ReplyLike = {
  name: string;
  attending: boolean;
  meal: string | null;
  allergies: string | null;
  party?: Companion[] | null;
};

export type Person = Companion & { label: string };

export function people(r: ReplyLike): Person[] {
  if (!r.attending) return [];
  const others = (r.party ?? []).map((p, i) => ({ ...p, label: p.name || `Guest ${i + 2}` }));
  return [{ name: r.name, meal: r.meal, allergies: r.allergies, label: r.name }, ...others];
}

/** "Evan: Beef (allergies: nuts) | Jane: Pork", or just "Beef" for a party of one. */
export function dinnerSummary(r: ReplyLike) {
  const ps = people(r);
  const one = (p: Person) => [p.meal, p.allergies && `allergies: ${p.allergies}`].filter(Boolean).join(", ");
  if (ps.length <= 1) return ps[0] ? one(ps[0]) : "";
  return ps.map((p) => `${p.label}: ${one(p)}`).join(" | ");
}

/** Every allergy in the reply, with whose it is when there's more than one person. */
export function allergySummary(r: ReplyLike) {
  const ps = people(r).filter((p) => p.allergies);
  if (!ps.length) return "";
  return r.party?.length ? ps.map((p) => `${p.label}: ${p.allergies}`).join(" | ") : ps[0].allergies!;
}

/** Names of everyone with the person who replied. */
export const companionNames = (r: ReplyLike) => people(r).slice(1).map((p) => p.name).filter(Boolean).join(", ");
