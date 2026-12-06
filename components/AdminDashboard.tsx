"use client";

import { useMemo, useState } from "react";
import { people, type Companion } from "@/lib/party";

export type AdminRow = {
  id: string;
  name: string;
  email: string | null;
  attending: boolean;
  party_size: number;
  meal: string | null;
  allergies: string | null;
  party: Companion[];
  song: string | null;
  note: string | null;
  plus_one_name: string | null;
  phone: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  created_at: string;
  updated_at: string;
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const dash = (v: string | null | undefined) => v || "–";

export default function AdminDashboard({
  rows: initial,
  meals,
  sheet,
}: {
  rows: AdminRow[];
  meals: string[];
  /** The Google Sheet is connected, so offer to copy every reply to it. */
  sheet: boolean;
}) {
  const [rows, setRows] = useState(initial);
  const [desc, setDesc] = useState(true);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState("");

  const yes = rows.filter((r) => r.attending);
  const coming = yes.reduce((a, r) => a + (r.party_size || 0), 0);
  const declines = rows.length - yes.length;
  // Everyone picks their own dinner, so count people, not replies.
  const everyone = yes.flatMap(people);
  const mealCounts = new Map<string, number>(meals.map((x) => [x, 0]));
  for (const p of everyone) if (p.meal) mealCounts.set(p.meal, (mealCounts.get(p.meal) ?? 0) + 1);
  const allergyCount = everyone.filter((p) => p.allergies).length;

  const sorted = useMemo(
    () => [...rows].sort((a, b) => (desc ? b.updated_at.localeCompare(a.updated_at) : a.updated_at.localeCompare(b.updated_at))),
    [rows, desc],
  );

  async function remove(id: string) {
    setError("");
    const res = await fetch(`/api/admin/rsvps/${id}`, { method: "DELETE" });
    setConfirming(null);
    if (res.ok || res.status === 404) setRows((rs) => rs.filter((r) => r.id !== id));
    else setError("Couldn't delete that reply. Try again.");
  }

  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState("");

  async function syncSheet() {
    setSyncing(true);
    setSynced("");
    try {
      const res = await fetch("/api/admin/sheet-sync", { method: "POST" });
      const d = await res.json().catch(() => ({}));
      setSynced(res.ok ? `Sent ${d.written} ${d.written === 1 ? "reply" : "replies"} to the Google Sheet.` : (d.error ?? "The sync didn't work."));
    } catch {
      setSynced("The sync didn't work. Check your connection.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="owner">
      <div className="admin-bar">
        <h3>Replies</h3>
        <div className="admin-acts">
          <a className="btn" href="/api/admin/rsvps.csv">Download CSV</a>
          {sheet && (
            <button className="btn ghost" type="button" disabled={syncing} onClick={syncSheet}>
              {syncing ? "Syncing…" : "Sync to Google Sheet"}
            </button>
          )}
        </div>
      </div>
      <div className="totals">
        <div>{coming}<small>Coming</small></div>
        <div>{declines}<small>Can&apos;t make it</small></div>
        <div>{rows.length}<small>Replies</small></div>
      </div>
      <div className="meals" aria-label="Meal counts">
        {[...mealCounts].map(([m, n]) => (
          <span key={m}><b>{n}</b>{m}</span>
        ))}
        <span className="allergy-count"><b>{allergyCount}</b>With allergies</span>
      </div>
      {synced && <p className="status" role="status">{synced}</p>}
      <p className="status err" role="status">{error}</p>
      <div className="tbl">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Reply</th>
              <th>Party</th>
              <th>Dinner</th>
              <th>Allergies</th>
              <th>Phone</th>
              <th>Address</th>
              <th>Song</th>
              <th>Note</th>
              <th aria-sort={desc ? "descending" : "ascending"}>
                <button className="sortbtn" type="button" onClick={() => setDesc((d) => !d)}>
                  Updated {desc ? "↓" : "↑"}
                </button>
              </th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {!sorted.length && (
              <tr><td colSpan={11} style={{ opacity: 0.7 }}>No replies yet. Share the link and they&apos;ll show up here.</td></tr>
            )}
            {sorted.map((r) => (
              <tr key={r.id}>
                <td className="c-name"><b>{r.name}</b>{r.email && <small><a href={`mailto:${r.email}`}>{r.email}</a></small>}</td>
                <td data-label="Reply"><span className={"pill " + (r.attending ? "y" : "n")}>{r.attending ? "Yes" : "No"}</span></td>
                <td data-label="Party">{r.attending ? r.party_size : "–"}{r.attending && r.plus_one_name && <small>+ {r.plus_one_name}</small>}</td>
                <td data-label="Dinner">
                  {r.attending
                    ? people(r).map((p, i) => (
                        <span className="who" key={i}>{r.party.length > 0 && <small>{p.label}</small>}{dash(p.meal)}</span>
                      ))
                    : "–"}
                </td>
                <td data-label="Allergies">
                  {people(r).some((p) => p.allergies)
                    ? people(r).filter((p) => p.allergies).map((p, i) => (
                        <span className="who" key={i}>{r.party.length > 0 && <small>{p.label}</small>}<b className="allergy">{p.allergies}</b></span>
                      ))
                    : "–"}
                </td>
                <td data-label="Phone">{r.phone ? <a href={`tel:${r.phone}`}>{r.phone}</a> : "–"}</td>
                <td data-label="Address">
                  {r.address_street || r.address_city ? (
                    <>
                      {r.address_street}
                      <small>{[r.address_city, [r.address_state, r.address_zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</small>
                    </>
                  ) : "–"}
                </td>
                <td data-label="Song">{dash(r.song)}</td>
                <td data-label="Note">{dash(r.note)}</td>
                <td data-label="Updated" style={{ whiteSpace: "nowrap" }}>{when(r.updated_at)}</td>
                <td className="c-acts">
                  {confirming === r.id ? (
                    <span className="confirm">
                      <button className="del sure" type="button" onClick={() => remove(r.id)}>Yes, delete</button>
                      <button className="del" type="button" onClick={() => setConfirming(null)}>Keep</button>
                    </span>
                  ) : (
                    <button className="del" type="button" onClick={() => setConfirming(r.id)} aria-label={`Delete reply from ${r.name}`}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
