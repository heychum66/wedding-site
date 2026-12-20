"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { people } from "@/lib/party";

type Reply = {
  name: string;
  email: string | null;
  attending: boolean;
  party_size: number;
  meal: string | null;
  allergies: string | null;
  song: string | null;
  note: string | null;
  plus_one_name?: string | null;
  party?: { name: string | null; meal: string | null; allergies: string | null }[];
  phone: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
};

type Guest = { name: string; email?: string | null; party_size: number; phone: string | null; plus_one_allowed?: boolean; plus_one?: boolean | null };

type Props = {
  meals: string[];
  maxParty: number;
  deadline: string;
  requireContact: boolean;
  dateLabel: string;
  /** At /admin: Evan or Remy typing in a mailed-back reply card. Email is optional and the deadline doesn't apply. */
  admin?: boolean;
};

const blank = () => ({
  name: "",
  email: "",
  att: "" as "" | "yes" | "no",
  meal: "",
  allergies: "",
  phone: "",
  street: "",
  city: "",
  state: "",
  zip: "",
  song: "",
  note: "",
  others: [] as Other[],
  /** One per seat after the guest's own: coming, not coming, or not answered yet. */
  seatOn: [] as (boolean | null)[],
  website: "",
});

/** Someone after the first seat, as typed in the form. */
type Other = { name: string; meal: string; allergies: string };
const blankOther = (): Other => ({ name: "", meal: "", allergies: "" });

const word = (n: number) => (n === 1 ? "guest" : "guests");

export default function Rsvp({ meals, maxParty, deadline, requireContact, dateLabel, admin = false }: Props) {
  const [f, setF] = useState(blank);
  const [saved, setSaved] = useState<Reply | null>(null);
  const [editing, setEditing] = useState(false);
  const [hasReply, setHasReply] = useState(false);
  const [closed, setClosed] = useState(false);
  const [status, setStatus] = useState({ text: "", err: false });
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState<string | null>(null);
  const [guest, setGuest] = useState<Guest | null>(null);
  const [canEmail, setCanEmail] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  // Personal invite links carry ?i=<code>. Otherwise the httpOnly cookie finds an earlier reply.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("i");
    fetch(code ? `/api/rsvp?i=${encodeURIComponent(code)}` : "/api/rsvp", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { reply: Reply | null; closed?: boolean; guest?: Guest; email?: boolean } | null) => {
        setClosed(!admin && (d?.closed ?? Date.now() > new Date(deadline).getTime()));
        setCanEmail(Boolean(d?.email));
        if (d?.guest) {
          const g = d.guest;
          setInvite(code);
          setGuest(g);
          // Every extra seat starts unanswered, unless the guest list already says whether the plus-one is coming.
          const extra = Math.max(0, Math.min(g.party_size, maxParty) - 1);
          const known = g.party_size === 2 && g.plus_one != null ? g.plus_one : null;
          setF((s) => ({ ...s, name: g.name, email: g.email ?? "", phone: g.phone ?? "", seatOn: Array(extra).fill(known) }));
        }
        if (!d?.reply) return;
        const r = d.reply;
        setHasReply(true);
        setSaved(r);
        const others = (r.party ?? []).map((p) => ({ name: p.name ?? "", meal: p.meal ?? "", allergies: p.allergies ?? "" }));
        setF((s) => ({
          ...s,
          name: r.name,
          email: r.email ?? s.email,
          att: r.attending ? "yes" : "no",
          meal: r.meal ?? "",
          allergies: r.allergies ?? "",
          phone: r.phone ?? "",
          street: r.address_street ?? "",
          city: r.address_city ?? "",
          state: r.address_state ?? "",
          zip: r.address_zip ?? "",
          song: r.song ?? "",
          note: r.note ?? "",
          others,
          // A saved yes fills the first seats with the people who came along; the rest were declined.
          seatOn: r.attending ? s.seatOn.map((_, i) => i < others.length) : s.seatOn,
        }));
      })
      .catch(() => {});
  }, [deadline, admin, maxParty]);

  const setOther = (i: number, k: keyof Other) => (e: { target: { value: string } }) =>
    setF((s) => {
      const others = [...s.others];
      while (others.length <= i) others.push(blankOther());
      others[i] = { ...others[i], [k]: e.target.value };
      return { ...s, others };
    });

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const setSeat = (i: number, on: boolean) =>
    setF((s) => ({ ...s, seatOn: s.seatOn.map((v, j) => (j === i ? on : v)) }));

  const seats = guest ? Math.min(guest.party_size, maxParty) : 1;
  const yes = f.att === "yes";
  // Seats 2…N that are coming, in order. Their details live in f.others at the same index.
  const comingSeats = f.seatOn.flatMap((on, i) => (on ? [i] : []));
  const coming = yes ? 1 + comingSeats.length : 0;

  // Seat 2 is "your guest" on a 2-seat invitation, otherwise "guest 1", "guest 2"…, on the card and in messages alike.
  const guestLabel = (i: number) => (seats === 2 ? "your guest" : `guest ${i + 1}`);

  function problem(): [string, string] | null {
    if (!f.att) return ["Let us know if you'll be there.", "att-y"];
    if (!f.name.trim()) return ["Add your name so we know who's coming.", "r-name"];
    if (yes && !meals.includes(f.meal)) return ["Pick your dinner.", "r-meal"];
    if (yes) {
      const open = f.seatOn.findIndex((v) => v == null);
      if (open !== -1) return [`Let us know if ${guestLabel(open)} is coming.`, `s${open}-y`];
      const hungry = comingSeats.find((i) => !meals.includes(f.others[i]?.meal ?? ""));
      if (hungry != null) return [`Pick a dinner for ${guestLabel(hungry)}.`, `r-o${hungry}-meal`];
    }
    if ((!admin || f.email.trim()) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()))
      return ["Add your email so we can send you a confirmation.", "r-email"];
    return null;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const bad = problem();
    if (bad) {
      setStatus({ text: bad[0], err: true });
      document.getElementById(bad[1])?.focus();
      return;
    }
    const body = {
      name: f.name.trim(),
      email: f.email.trim(),
      attending: yes,
      party_size: yes ? coming : 1,
      meal: yes ? f.meal : null,
      allergies: yes ? f.allergies.trim().slice(0, 300) : "",
      phone: f.phone.trim(),
      address_street: f.street.trim(),
      address_city: f.city.trim(),
      address_state: f.state.trim(),
      address_zip: f.zip.trim(),
      song: f.song.trim().slice(0, 140),
      note: f.note.trim().slice(0, 600),
      party: yes
        ? comingSeats.map((i) => {
            const o = f.others[i] ?? blankOther();
            return { name: o.name.trim().slice(0, 120), meal: o.meal, allergies: o.allergies.trim().slice(0, 300) };
          })
        : [],
      website: f.website,
      ...(invite ? { invite } : {}),
    };
    setBusy(true);
    setStatus({ text: "Sending…", err: false });
    try {
      const res = await fetch(admin ? "/api/admin/reply" : "/api/rsvp", {
        // An invite's reply is found by its code, so it can always be sent as new.
        method: hasReply && !invite && !admin ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await res.json().catch(() => ({}));
      if (res.status === 404 && hasReply) {
        // Cookie went stale (reply deleted). Send it as a new one.
        setHasReply(false);
        setStatus({ text: d.error ?? "Send it again to save a fresh reply.", err: true });
        return;
      }
      if (res.status === 403) setClosed(true);
      if (!res.ok) {
        setStatus({ text: d.error ?? "That didn't go through. Check your connection and try again.", err: true });
        return;
      }
      setStatus({ text: "", err: false });
      setHasReply(true);
      setSaved(d.reply);
      setEditing(false);
      // Saved companions are the coming seats, packed in order: match the form to that.
      const kept = comingSeats.map((i) => f.others[i] ?? blankOther());
      setF((s) => ({ ...s, others: kept, seatOn: s.seatOn.map((_, i) => yes && i < kept.length) }));
    } catch {
      setStatus({ text: "That didn't go through. Check your connection and try again.", err: true });
    } finally {
      setBusy(false);
    }
  }

  // The first thing on the form, in big type: exactly how many people this invitation is for.
  const seatBanner = guest && (
    <div className="seats-hero">
      <span className="seats-num">{seats}</span>
      <p>
        <span className="line seats-what">{seats === 1 ? "seat reserved" : "seats reserved"}</span>
        <span className="line">{seats === 1 ? "just for you" : `for you and ${seats - 1} ${word(seats - 1)}`}</span>
        <span className="line seats-fine">Adults only</span>
      </p>
    </div>
  );

  if (saved && !editing) {
    return (
      <>
      <div className="done">
        <h3>{admin ? (saved.attending ? "Recorded: coming" : "Recorded: can't make it") : saved.attending ? "You're on the list" : "We'll miss you"}</h3>
        {saved.attending ? (
          <>
            {seats > 1 && (
              <p className="done-count">
                {saved.party_size} of {seats} seats filled
              </p>
            )}
            <ul className="done-list">
              {people(saved).map((p, i) => (
                <li key={i}>
                  <b>{i === 0 ? (admin ? p.label : "You") : p.label}</b>
                  {p.meal}
                  {p.allergies && <small>Allergies: {p.allergies}</small>}
                </li>
              ))}
            </ul>
            {!admin && <p style={{ margin: 0 }}>See you {dateLabel}!</p>}
          </>
        ) : (
          <p style={{ margin: 0 }}>Thanks for letting us know. We&apos;ll raise a glass for you.</p>
        )}
        {saved.email && canEmail && <p className="fine" style={{ margin: 0 }}>{admin ? "A confirmation was emailed to" : "We've emailed a confirmation to"} {saved.email}.</p>}
        {!closed && (
          <button className="btn ghost" style={{ justifySelf: "start" }} type="button" onClick={() => setEditing(true)}>
            {admin ? "Edit this reply" : "Change my reply"}
          </button>
        )}
      </div>
      </>
    );
  }

  if (closed) {
    return (
      <div className="done">
        <h3>RSVPs are closed</h3>
        <p style={{ margin: 0 }}>The reply deadline has passed. If you still need to reach us, get in touch with Evan or Remy directly.</p>
      </div>
    );
  }

  const req = requireContact;
  const opt = req ? "" : " (optional)";
  return (
    <>
    {seatBanner}
    <form onSubmit={submit} noValidate>
      <fieldset className="f">
        <legend>{admin ? "Are they coming?" : "Will you be there?"}</legend>
        <div className="choice">
          <input type="radio" name="att" id="att-y" value="yes" checked={f.att === "yes"} onChange={set("att")} />
          <label htmlFor="att-y">Wouldn&apos;t miss it</label>
          <input type="radio" name="att" id="att-n" value="no" checked={f.att === "no"} onChange={set("att")} />
          <label htmlFor="att-n">Celebrating from afar</label>
        </div>
      </fieldset>
      <fieldset className={yes ? "person" : "f"}>
        {yes && <legend className="person-h">{seats > 1 ? "Seat 1 · You" : "You"}</legend>}
        <div className="f">
          <label htmlFor="r-name">Your name</label>
          <input id="r-name" ref={nameRef} autoComplete="name" placeholder="First and last" required value={f.name} onChange={set("name")} maxLength={200} />
        </div>
        {yes && (
          <div className="two">
            <div className="f">
              <label htmlFor="r-meal">Your dinner</label>
              <select id="r-meal" value={f.meal} onChange={set("meal")} className={f.meal ? undefined : "unpicked"}>
                <option value="" disabled>Choose a dinner</option>
                {meals.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="f">
              <label htmlFor="r-allergy">Your food allergies</label>
              <input id="r-allergy" placeholder="Leave blank if none" value={f.allergies} onChange={set("allergies")} maxLength={300} />
            </div>
          </div>
        )}
      </fieldset>
      {yes &&
        f.seatOn.map((on, i) => {
          const o = f.others[i] ?? blankOther();
          const n = i + 2;
          return (
            <fieldset className={"person" + (on === false ? " off" : "")} key={i}>
              <legend className="person-h">Seat {n} · {guestLabel(i)}</legend>
              <div className="choice" role="radiogroup" aria-label={`Is ${guestLabel(i)} coming?`}>
                <input type="radio" name={`s${i}`} id={`s${i}-y`} checked={on === true} onChange={() => setSeat(i, true)} />
                <label htmlFor={`s${i}-y`}>Coming</label>
                <input type="radio" name={`s${i}`} id={`s${i}-n`} checked={on === false} onChange={() => setSeat(i, false)} />
                <label htmlFor={`s${i}-n`}>Not coming</label>
              </div>
              {on && (
                <>
                  <div className="f">
                    <label htmlFor={`r-o${i}-name`}>Their name</label>
                    <input id={`r-o${i}-name`} placeholder="For their place card" value={o.name} onChange={setOther(i, "name")} maxLength={120} />
                  </div>
                  <div className="two">
                    <div className="f">
                      <label htmlFor={`r-o${i}-meal`}>Their dinner</label>
                      <select id={`r-o${i}-meal`} value={o.meal} onChange={setOther(i, "meal")} className={o.meal ? undefined : "unpicked"}>
                        <option value="" disabled>Choose a dinner</option>
                        {meals.map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                    <div className="f">
                      <label htmlFor={`r-o${i}-allergy`}>Their food allergies</label>
                      <input id={`r-o${i}-allergy`} placeholder="Leave blank if none" value={o.allergies} onChange={setOther(i, "allergies")} maxLength={300} />
                    </div>
                  </div>
                </>
              )}
            </fieldset>
          );
        })}
      <div className="f">
        <label htmlFor="r-email">{admin ? "Email (optional)" : "Email"}</label>
        <input id="r-email" type="email" autoComplete="email" inputMode="email" placeholder={admin ? "If they wrote one, they get a confirmation" : "We'll send your confirmation here"} required={!admin} value={f.email} onChange={set("email")} maxLength={200} />
      </div>
      <div className="f">
        <label htmlFor="r-phone">Phone{opt}</label>
        <input id="r-phone" type="tel" autoComplete="tel" placeholder="For day-of updates" value={f.phone} onChange={set("phone")} maxLength={40} required={req} />
      </div>
      <fieldset className="f">
        <legend>Mailing address{opt}</legend>
        <div className="addr">
          <div className="f">
            <label htmlFor="r-street" className="sr-only">Street address</label>
            <input id="r-street" autoComplete="street-address" placeholder="Street address" value={f.street} onChange={set("street")} maxLength={200} required={req} />
          </div>
          <div className="addr-row">
            <div className="f">
              <label htmlFor="r-city" className="sr-only">City</label>
              <input id="r-city" autoComplete="address-level2" placeholder="City" value={f.city} onChange={set("city")} maxLength={100} required={req} />
            </div>
            <div className="f">
              <label htmlFor="r-state" className="sr-only">State</label>
              <input id="r-state" autoComplete="address-level1" placeholder="State" value={f.state} onChange={set("state")} maxLength={60} required={req} />
            </div>
            <div className="f">
              <label htmlFor="r-zip" className="sr-only">ZIP code</label>
              <input id="r-zip" autoComplete="postal-code" inputMode="numeric" placeholder="ZIP" value={f.zip} onChange={set("zip")} maxLength={20} required={req} />
            </div>
          </div>
        </div>
      </fieldset>
      <div className="f">
        <label htmlFor="r-song">Song request</label>
        <input id="r-song" placeholder="The one that gets you dancing" value={f.song} onChange={set("song")} maxLength={140} />
      </div>
      <div className="f">
        <label htmlFor="r-note">Note for Evan &amp; Remy</label>
        <textarea id="r-note" rows={2} placeholder="Well wishes, bad jokes" value={f.note} onChange={set("note")} maxLength={600} />
      </div>
      {/* Honeypot: hidden from people and screen readers, irresistible to bots. */}
      <div className="hp" aria-hidden="true">
        <label htmlFor="r-website">Website</label>
        <input id="r-website" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} />
      </div>
      <button className="btn" type="submit" disabled={busy}>
        {admin ? "Save reply" : "Send RSVP"}
        {yes && seats > 1 && f.seatOn.every((v) => v != null) && <> · {coming} of {seats} coming</>}
      </button>
      <div className={"status" + (status.err ? " err" : "")} role="status">
        {status.text}
      </div>
    </form>
    </>
  );
}
