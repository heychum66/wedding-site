import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { site } from "@/content/site";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { db, type GuestRow, type RsvpRow } from "@/lib/db";
import { emailEnabled } from "@/lib/guests";
import { sheetEnabled } from "@/lib/sheet";
import AdminDashboard, { type AdminRow } from "@/components/AdminDashboard";
import AdminGuests, { type GuestListRow } from "@/components/AdminGuests";
import AdminTabs from "@/components/AdminTabs";
import AdminTestMode from "@/components/AdminTestMode";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Guest list · Evan & Remy", robots: { index: false, follow: false } };

async function GuestList() {
  // proxy.ts already guards /admin; checking again keeps the page safe on its own.
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) redirect("/admin/login");
  const sql = db();
  const [rows, guests, settings] = await Promise.all([
    sql<RsvpRow[]>`select * from rsvps order by updated_at desc`,
    sql<(GuestRow & { attending: boolean | null; replied_party: number | null; plus_one_name: string | null })[]>`
      select g.*, r.attending, r.party_size as replied_party, r.plus_one_name
      from guests g left join rsvps r on r.guest_id = g.id
      order by g.name`,
    getSettings(),
  ]);
  const data: AdminRow[] = rows.map((r) => ({
    ...r,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  }));
  const invites: GuestListRow[] = guests.map((g) => ({
    id: g.id,
    invite_token: g.invite_token,
    pin: g.pin,
    name: g.name,
    first_name: g.first_name,
    last_name: g.last_name,
    party_size: g.party_size,
    phone: g.phone,
    email: g.email,
    plus_one_allowed: g.plus_one_allowed,
    plus_one: g.plus_one,
    plus_one_name: g.plus_one_name,
    side: g.side,
    texted_at: g.texted_at?.toISOString() ?? null,
    emailed_at: g.emailed_at?.toISOString() ?? null,
    attending: g.attending,
    replied_party: g.replied_party,
  }));
  return (
    <AdminTabs
      testMode={settings.test_mode}
      panels={[
        {
          id: "guests",
          label: "Guests",
          badge: invites.length,
          node: (
            <AdminGuests
              guests={invites}
              inviteText={site.inviteText}
              couple={site.names}
              maxExtra={site.maxPartySize - 1}
              test={{ on: settings.test_mode, phone: settings.test_phone, email: settings.test_email }}
              canEmail={emailEnabled()}
            />
          ),
        },
        { id: "replies", label: "Replies", badge: data.length, node: <AdminDashboard rows={data} meals={site.meals} sheet={sheetEnabled()} /> },
        { id: "test", label: "Test mode", node: <AdminTestMode settings={settings} /> },
      ]}
    />
  );
}

export default function AdminPage() {
  return (
    <main className="s rsvp-sec admin">
      <div className="wrap">
        <Suspense fallback={<p style={{ color: "var(--ink-soft)" }}>Loading the guest list…</p>}>
          <GuestList />
        </Suspense>
      </div>
    </main>
  );
}
