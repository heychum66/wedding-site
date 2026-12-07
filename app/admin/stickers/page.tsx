import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { db, type GuestRow } from "@/lib/db";
import { inviteUrl } from "@/lib/guests";
import PrintButton from "@/components/PrintButton";

export const metadata: Metadata = { title: "QR stickers · Evan & Remy", robots: { index: false, follow: false } };

/** Where the codes point: the real site address, so stickers keep working once printed. */
async function origin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function Sheet({ searchParams }: { searchParams: Promise<{ only?: string }> }) {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) redirect("/admin/login");
  const only = (await searchParams).only;
  const guests = await db()<(GuestRow & { replied: boolean })[]>`
    select g.*, (r.id is not null) as replied from guests g left join rsvps r on r.guest_id = g.id
    order by g.last_name nulls last, g.first_name, g.name`;
  const list = only === "waiting" ? guests.filter((g) => !g.replied) : guests;
  const base = await origin();
  const codes = await Promise.all(
    list.map(async (g) => ({
      g,
      svg: await QRCode.toString(inviteUrl(base, g.invite_token), { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0B1A33", light: "#0000" } }),
    })),
  );
  return (
    <>
      <div className="no-print sticker-help">
        <h2>QR stickers</h2>
        <p>
          <span className="line">One sticker per invitation. Scanning it opens that guest&apos;s own RSVP.</span>
          <span className="line">Sized for 2-inch square labels, 12 per sheet (3 across, 4 down).</span>
          <span className="line">Print one page on plain paper first and hold it up to a label sheet.</span>
        </p>
        <p className="sticker-acts">
          <PrintButton />
          <a className="btn ghost" href="/admin/stickers">All guests ({guests.length})</a>
          <a className="btn ghost" href="/admin/stickers?only=waiting">Not replied yet ({guests.filter((g) => !g.replied).length})</a>
          <a className="btn ghost" href="/admin#guests">Back</a>
        </p>
        <p className="fine">In the print dialog: paper size Letter, scale 100% (not &ldquo;fit to page&rdquo;), margins none.</p>
      </div>
      {/* One grid per printed sheet of 12. */}
      {Array.from({ length: Math.ceil(codes.length / 12) }, (_, i) => codes.slice(i * 12, i * 12 + 12)).map((sheet, i) => (
        <div className="stickers" key={i}>
          {sheet.map(({ g, svg }) => (
            <div className="sticker" key={g.id}>
              <span className="st-top">Scan to RSVP</span>
              <span className="st-qr" dangerouslySetInnerHTML={{ __html: svg }} />
              <span className="st-name">{g.name}</span>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

export default function Stickers({ searchParams }: PageProps<"/admin/stickers">) {
  return (
    <main className="print-page">
      <Suspense fallback={<p className="no-print">Making the codes…</p>}>
        <Sheet searchParams={searchParams as Promise<{ only?: string }>} />
      </Suspense>
    </main>
  );
}
