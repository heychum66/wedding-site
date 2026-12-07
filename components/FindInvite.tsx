"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * The RSVP page's only form: find your invitation, then reply there. Every reply belongs to an
 * invitation, so one guest can't send two, and their seat count always holds.
 */
export default function FindInvite() {
  const router = useRouter();
  const [contact, setContact] = useState("");
  const [last, setLast] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState({ text: "", err: false });
  // Replied from this phone before? Their invitation is one tap away.
  const [mine, setMine] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/rsvp", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.invite && setMine(d.invite))
      .catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!last.trim() || !contact.trim()) {
      setStatus({ text: "Add your last name and your phone number or email.", err: true });
      return;
    }
    setBusy(true);
    setStatus({ text: "Looking for your invitation…", err: false });
    try {
      const res = await fetch("/api/rsvp/find", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact, last }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.invite) {
        setStatus({ text: d.error ?? "That didn't go through. Try again.", err: true });
        setBusy(false);
        return;
      }
      setStatus({ text: "Found it! Opening your invitation…", err: false });
      router.push(d.invite + "#reply");
    } catch {
      setStatus({ text: "That didn't go through. Check your connection and try again.", err: true });
      setBusy(false);
    }
  }

  return (
    <>
      {mine && (
        <p className="seat-note">
          <span className="line">You&apos;ve already replied.</span>
          <a className="btn" href={mine + "#reply"}>See or change my reply</a>
        </p>
      )}
      <form onSubmit={submit} noValidate>
        <div className="f">
          <label htmlFor="fi-last">Your last name</label>
          <input id="fi-last" autoComplete="family-name" placeholder="As it is on your invitation" value={last} onChange={(e) => setLast(e.target.value)} maxLength={100} />
        </div>
        <div className="f">
          <label htmlFor="fi-contact">Phone number or email</label>
          <input id="fi-contact" autoComplete="tel" inputMode="text" placeholder="The one your invitation came to" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={200} />
        </div>
        <button className="btn" type="submit" disabled={busy}>
          Find my invitation
        </button>
        <div className={"status" + (status.err ? " err" : "")} role="status">
          {status.text}
        </div>
      </form>
    </>
  );
}
