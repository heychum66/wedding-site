"use client";

import { useState, type FormEvent } from "react";

/** The RSVP page's only form: the code from the paper invitation, plus a last name, opens that guest's reply. */
export default function FindInvite() {
  const [code, setCode] = useState("");
  const [last, setLast] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function find(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/rsvp/find", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, last }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.invite) {
        window.location.assign(d.invite + "#reply");
        return;
      }
      setError(d.error ?? "That didn't work. Try again.");
    } catch {
      setError("That didn't go through. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <form className="find" onSubmit={find}>
      <label>
        <span className="eyebrow">Your code</span>
        <input
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          placeholder="1234"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
          required
        />
      </label>
      <label>
        <span className="eyebrow">Your last name</span>
        <input autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} required />
      </label>
      <button className="btn" type="submit" disabled={busy || code.length !== 4 || !last.trim()}>
        {busy ? "Finding…" : "Find my invitation"}
      </button>
      {error && <p className="find-err" role="alert">{error}</p>}
    </form>
  );
}
