import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { db, type GuestRow, type RsvpRow } from "@/lib/db";
import { sendToSheet, sheetEvent } from "@/lib/sheet";

type Row = RsvpRow & { invited_as: GuestRow["name"] | null; side: GuestRow["side"] };

/** Sends every reply on the site to the Google Sheet, so it matches even if a log was ever missed. */
export async function POST() {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rows = await db()<Row[]>`
    select r.*, g.name as invited_as, g.side
    from rsvps r left join guests g on g.id = r.guest_id
    order by r.created_at`;
  try {
    const written = await sendToSheet(
      rows.map((r) => sheetEvent("Sync from site", r, r.invited_as ? { name: r.invited_as, side: r.side } : null)),
    );
    return Response.json({ ok: true, written });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "The sheet didn't answer." }, { status: 502 });
  }
}
