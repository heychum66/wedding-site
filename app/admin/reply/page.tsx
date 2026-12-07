import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { site } from "@/content/site";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { dateShort } from "@/lib/dates";
import { guestByToken } from "@/lib/guests";
import Rsvp from "@/components/Rsvp";

export const metadata: Metadata = { title: "Record a reply card · Evan & Remy", robots: { index: false, follow: false } };

async function Recorder({ searchParams }: { searchParams: Promise<{ i?: string }> }) {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) redirect("/admin/login");
  const guest = await guestByToken((await searchParams).i);
  if (!guest) {
    return (
      <p>
        That guest wasn&apos;t found. <a href="/admin#guests">Back to the guest list</a>
      </p>
    );
  }
  return (
    <>
      <p className="eyebrow">Reply card</p>
      <h2 className="inv-h" style={{ textAlign: "left", margin: "8px 0 6px" }}>{guest.name}</h2>
      <p className="fine" style={{ marginTop: 0 }}>
        <span className="line">Copy what they wrote on the card.</span>
        <span className="line">{guest.party_size === 1 ? "1 seat" : `${guest.party_size} seats`} on this invitation.</span>
      </p>
      <Rsvp
        meals={site.meals}
        maxParty={site.maxPartySize}
        deadline={site.rsvpDeadline}
        requireContact={false}
        dateLabel={dateShort}
        greet={false}
        admin
      />
      <p style={{ marginTop: 28 }}>
        <a href="/admin#guests">Back to the guest list</a>
      </p>
    </>
  );
}

/** Evan or Remy typing in a reply card that came back in the mail. */
export default function RecordReply({ searchParams }: PageProps<"/admin/reply">) {
  return (
    <main className="s rsvp-sec admin">
      <div className="wrap" style={{ maxWidth: 640 }}>
        <Suspense fallback={<p>Loading…</p>}>
          <Recorder searchParams={searchParams as Promise<{ i?: string }>} />
        </Suspense>
      </div>
    </main>
  );
}
