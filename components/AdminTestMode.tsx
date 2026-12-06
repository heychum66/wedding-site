"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Settings = { test_mode: boolean; test_phone: string | null; test_email: string | null };

/** The switch between rehearsing (everything comes to you) and sending to guests for real. */
export default function AdminTestMode({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [phone, setPhone] = useState(settings.test_phone ?? "");
  const [email, setEmail] = useState(settings.test_email ?? "");
  const [confirming, setConfirming] = useState(false);
  const [status, setStatus] = useState({ text: "", err: false });
  const [busy, setBusy] = useState(false);
  const on = settings.test_mode;

  async function save(testMode: boolean, e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setStatus({ text: "", err: false });
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ test_mode: testMode, test_phone: phone, test_email: email }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ text: d.error ?? "That didn't save.", err: true });
        return;
      }
      setConfirming(false);
      setStatus({ text: testMode ? "Saved." : "Test mode is off. Invites now go to guests.", err: false });
      router.refresh();
    } catch {
      setStatus({ text: "That didn't save. Check your connection.", err: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={"testmode" + (on ? " on" : " off")}>
      <div className="testmode-head">
        <span className="testmode-pill">{on ? "Test mode is on" : "Live: sending to guests"}</span>
        <p>
          {on
            ? "Nothing goes to guests. Invite texts open addressed to your phone, and “Email me this invitation” goes to your email."
            : "Invite texts and emails go to the guests themselves."}
        </p>
      </div>
      {on ? (
        <form className="testmode-form" onSubmit={(e) => save(true, e)}>
          <div className="f">
            <label htmlFor="t-phone">Your phone (test texts)</label>
            <input id="t-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} />
          </div>
          <div className="f">
            <label htmlFor="t-email">Your email (test emails)</label>
            <input id="t-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
          </div>
          <div className="testmode-acts">
            <button className="btn ghost" type="submit" disabled={busy}>Save</button>
            {confirming ? (
              <>
                <button className="btn" type="button" disabled={busy} onClick={() => save(false)}>Yes, send to guests</button>
                <button className="btn ghost" type="button" onClick={() => setConfirming(false)}>Keep testing</button>
              </>
            ) : (
              <button className="btn" type="button" onClick={() => setConfirming(true)}>Turn off test mode</button>
            )}
          </div>
        </form>
      ) : (
        <div className="testmode-acts">
          <button className="btn ghost" type="button" disabled={busy} onClick={() => save(true)}>Turn test mode back on</button>
        </div>
      )}
      <p className={"status" + (status.err ? " err" : "")} role="status">{status.text}</p>
    </div>
  );
}
