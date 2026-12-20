import type { Metadata } from "next";
import { site } from "@/content/site";
import PrintButton from "@/components/PrintButton";

export const metadata: Metadata = { title: "Reply cards · Evan & Remy", robots: { index: false, follow: false } };

const by = site.rsvpDeadlineLabel.replace(/^By/, "by");
/** "Beef (gluten-free)" → "Beef", for the circle-one row; the note goes in the key underneath. */
const short = (m: string) => m.replace(/\s*\(.*\)$/, "");

function Card() {
  return (
    <div className="rcard">
      <p className="rc-eyebrow">Kindly reply {by}</p>
      <p className="rc-names">
        {site.names.first} &amp; {site.names.second}
      </p>
      <div className="rc-line">
        <span>Name</span>
      </div>
      {/* You fill in the code and seats before mailing; the guest fills in how many are coming. */}
      <div className="rc-row">
        <div className="rc-line">
          <span>Code</span>
        </div>
        <div className="rc-line">
          <span>Seats reserved</span>
        </div>
      </div>
      <p className="rc-choice">
        <span>&#9675; Joyfully accepts</span>
        <span>&#9675; Regretfully declines</span>
      </p>
      <div className="rc-line rc-attend">
        <span>Number attending</span>
      </div>
      <p className="rc-label">For each guest, write their name and circle a dinner</p>
      {Array.from({ length: site.maxPartySize }, (_, i) => (
        <div className="rc-guest" key={i}>
          <span className="rc-blank" />
          <span className="rc-meals">{site.meals.map(short).join("  ·  ")}</span>
        </div>
      ))}
      <p className="rc-key">{site.meals.join(" · ")}</p>
      <div className="rc-line">
        <span>Food allergies</span>
      </div>
      <div className="rc-line">
        <span>A song that gets you dancing</span>
      </div>
      <p className="rc-foot">Or scan the QR code on your invitation to reply online.</p>
    </div>
  );
}

/** A mail-back reply card, 4.25 × 5.5 in (A2), four to a Letter sheet. Cut along the dotted lines. */
export default function ReplyCards() {
  return (
    <main className="print-page">
      <div className="no-print sticker-help">
        <h2>Reply cards</h2>
        <p>
          <span className="line">Four A2 cards (4.25 × 5.5 in) per Letter sheet. Cut along the dotted lines.</span>
          <span className="line">Every card is the same, so print as many sheets as you need.</span>
          <span className="line">Before mailing, write each guest&apos;s code and seats reserved on their card.</span>
          <span className="line">When one comes back, use Record reply card on that guest in the admin page.</span>
        </p>
        <p className="sticker-acts">
          <PrintButton />
          <a className="btn ghost" href="/admin#guests">Back</a>
        </p>
        <p className="fine">In the print dialog: paper size Letter, scale 100%, margins none. Heavier card stock works best.</p>
      </div>
      <div className="rcards">
        <Card />
        <Card />
        <Card />
        <Card />
      </div>
    </main>
  );
}
