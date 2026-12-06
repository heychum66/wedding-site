import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/content/site";
import { googleCalendarUrl, outlookCalendarUrl } from "@/lib/calendar";
import { dateShort } from "@/lib/dates";
import AddToCalendar from "@/components/AddToCalendar";
import InviteGreeting from "@/components/InviteGreeting";
import MapLinks from "@/components/MapLinks";
import Rsvp from "@/components/Rsvp";
import Spray from "@/components/Spray";
import SprayAnimator from "@/components/SprayAnimator";

export const metadata: Metadata = {
  title: "You're invited · Evan & Remy",
  robots: { index: false, follow: false },
};

const { names, invitation: inv, ceremony, reception } = site;

const CALENDARS = [
  { label: "Apple Calendar", href: "/api/calendar.ics", download: "evan-and-remy.ics" },
  { label: "Google Calendar", href: googleCalendarUrl },
  { label: "Outlook", href: outlookCalendarUrl },
];

/**
 * The digital invitation: what a guest opens from their text. Its own page, no site nav:
 * the invitation card, the reply form, the two stops, and a way into the full website.
 */
export default function Invite() {
  return (
    <main className="inv">
      <SprayAnimator />

      <section className="inv-top">
        <InviteGreeting />
        <div className="inv-card">
          <Spray corner="tl" preset="card" index={20} />
          <Spray corner="tr" preset="card" seed={5} index={21} />
          <Spray corner="bl" preset="card" seed={9} index={22} />
          <Spray corner="br" preset="card" seed={13} index={23} />
          <div className="mono" aria-hidden="true">E<span>&amp;</span>R</div>
          <h1 className="inv-names">
            {names.first}
            <span className="amp">&amp;</span>
            {names.second}
          </h1>
          <p className="inv-request">{inv.request}</p>
          <p className="inv-when">
            {inv.date}
            <br />
            {inv.year}
            <br />
            {inv.time}
          </p>
          <p className="inv-where">
            {inv.place}
            <br />
            {inv.city}
          </p>
          <p className="inv-reception">{inv.reception}</p>
          <p className="inv-attire">Formal attire</p>
        </div>
        <a className="inv-next" href="#reply">
          Kindly reply {site.rsvpDeadlineLabel.toLowerCase()}
          <span aria-hidden="true">↓</span>
        </a>
      </section>

      <section className="s rsvp-sec inv-reply" id="reply">
        <div className="wrap">
          <h2 className="inv-h">Kindly reply</h2>
          <p className="inv-sub">{site.rsvpDeadlineLabel}</p>
          <div className="inv-form">
            <Rsvp
              meals={site.meals}
              maxParty={site.maxPartySize}
              deadline={site.rsvpDeadline}
              requireContact={site.requireContact}
              dateLabel={dateShort}
              greet={false}
            />
          </div>
        </div>
      </section>

      <section className="s inv-details">
        <div className="wrap">
          <h2 className="inv-h">The details</h2>
          <div className="inv-stops">
            <div>
              <span className="eyebrow">{ceremony.label} · {ceremony.time}</span>
              <h3>{ceremony.name}</h3>
              <address>{ceremony.street}, {ceremony.city}, {ceremony.region} {ceremony.zip}</address>
              <MapLinks place={ceremony} />
            </div>
            <div>
              <span className="eyebrow">{reception.label} · To follow</span>
              <h3>{reception.name}</h3>
              <address>{reception.street}, {reception.city}, {reception.region} {reception.zip}</address>
              <MapLinks place={reception} />
            </div>
          </div>
          <AddToCalendar options={CALENDARS} />
        </div>
      </section>

      <section className="inv-site">
        <div className="wrap">
          <p>Travel, parking, the registry, what to wear and more are on our wedding website.</p>
          <Link className="btn" href="/">Visit our wedding website</Link>
        </div>
      </section>
    </main>
  );
}
