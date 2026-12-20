import { guestByCode } from "@/lib/guests";
import { clientIp, rateLimited } from "@/lib/rsvp";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The code on a paper invitation plus a last name → that guest's own reply page. */
export async function POST(req: Request) {
  // Separate from the reply limit: 5 tries per 10 minutes is plenty for typos, useless for guessing.
  if (await rateLimited("find:" + clientIp(req))) {
    return json({ error: "Too many tries. Wait a few minutes, or text us and we'll help." }, 429);
  }
  const body = await req.json().catch(() => null);
  const guest = await guestByCode(body?.code, body?.last);
  if (!guest) {
    return json({ error: "We couldn't find that one. Check the code on your invitation, or text us." }, 404);
  }
  return json({ invite: `/invite?i=${guest.invite_token}` });
}
