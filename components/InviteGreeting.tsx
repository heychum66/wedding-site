"use client";

import { useEffect, useState } from "react";

/** "Dear Jane," above the invitation, from the guest's personal link (?i=…). Nothing for a plain visit. */
export default function InviteGreeting() {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    const code = new URLSearchParams(location.search).get("i");
    if (!code) return;
    fetch(`/api/rsvp?i=${encodeURIComponent(code)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { guest?: { name: string; first_name?: string | null } } | null) => {
        if (d?.guest) setName(d.guest.first_name || d.guest.name);
      })
      .catch(() => {});
  }, []);
  return <p className={"inv-dear" + (name ? " on" : "")}>{name ? `Dear ${name},` : " "}</p>;
}
