"use client";

import { useEffect, useState } from "react";

/** On the RSVP page: anyone who replied from this phone gets a button straight back to their reply. */
export default function ReplyHelp() {
  const [mine, setMine] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/rsvp", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.invite && setMine(d.invite))
      .catch(() => {});
  }, []);
  if (!mine) return null;
  return (
    <div className="reply-back">
      <p>You&apos;ve already replied.</p>
      <a className="btn" href={mine + "#reply"}>See or change my reply</a>
    </div>
  );
}
