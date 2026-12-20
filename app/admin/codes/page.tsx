import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { db, type GuestRow } from "@/lib/db";
import { replyQrSvg, replyUrl } from "@/lib/reply-qr";
import PrintButton from "@/components/PrintButton";

export const metadata: Metadata = { title: "Reply codes · Evan & Remy", robots: { index: false, follow: false } };

async function Codes({ searchParams }: { searchParams: Promise<{ only?: string }> }) {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) redirect("/admin/login");
  const only = (await searchParams).only;
  const guests = await db()<(GuestRow & { replied: boolean })[]>`
    select g.*, (r.id is not null) as replied from guests g left join rsvps r on r.guest_id = g.id
    order by g.last_name nulls last, g.first_name, g.name`;
  const list = only === "waiting" ? guests.filter((g) => !g.replied) : guests;
  const url = await replyUrl();
  return (
    <>
      <div className="no-print sticker-help">
        <h2>Reply codes</h2>
        <p>
          <span className="line">Every invitation gets the same QR code. It opens the reply page.</span>
          <span className="line">Guests type their 4-digit code and their last name to open their own reply.</span>
        </p>
        <div className="qr-block">
          <span className="qr-big" dangerouslySetInnerHTML={{ __html: await replyQrSvg() }} />
          <div>
            <p className="fine">Points to <b>{url}</b></p>
            <p className="sticker-acts">
              <a className="btn" href="/api/admin/reply-qr?format=svg" download>Download QR (SVG)</a>
              <a className="btn ghost" href="/api/admin/reply-qr?format=png" download>Download QR (PNG)</a>
            </p>
            <p className="fine">
              <span className="line">Send the SVG to your printer. It stays sharp at any size.</span>
              <span className="line">Scan it with your phone before you send it.</span>
            </p>
          </div>
        </div>
        <h2>Codes for your envelopes</h2>
        <p>
          <span className="line">Write each code in the blank on that guest&apos;s invitation.</span>
          <span className="line">Sorted by last name. Print it to check off as you go.</span>
        </p>
        <p className="sticker-acts">
          <PrintButton />
          <a className="btn ghost" href="/admin/codes">All guests ({guests.length})</a>
          <a className="btn ghost" href="/admin/codes?only=waiting">Not replied yet ({guests.filter((g) => !g.replied).length})</a>
          <a className="btn ghost" href="/admin#guests">Back</a>
        </p>
      </div>
      <table className="code-list">
        <thead>
          <tr><th>Guest</th><th>Code</th><th>Seats</th><th aria-label="Done" /></tr>
        </thead>
        <tbody>
          {list.map((g) => (
            <tr key={g.id}>
              <td>{g.name}</td>
              <td className="cl-code">{g.pin}</td>
              <td>{g.party_size}</td>
              <td className="cl-box">&#9744;</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default function CodesPage({ searchParams }: PageProps<"/admin/codes">) {
  return (
    <main className="print-page">
      <Suspense fallback={<p className="no-print">Loading the codes…</p>}>
        <Codes searchParams={searchParams as Promise<{ only?: string }>} />
      </Suspense>
    </main>
  );
}
