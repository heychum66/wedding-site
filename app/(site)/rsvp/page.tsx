import type { Metadata } from "next";
import { site } from "@/content/site";
import ReplyHelp from "@/components/ReplyHelp";
import SectionHead from "@/components/SectionHead";
import Spray from "@/components/Spray";

export const metadata: Metadata = { title: "RSVP · Evan & Remy" };

const by = site.rsvpDeadlineLabel.replace(/^By/, "by");

/** No form here: every reply comes from a guest's own invitation (link, QR sticker or mail-back card). */
export default function RsvpPage() {
  return (
    <section className="s rsvp-sec" id="rsvp">
      <Spray corner="br" preset="band" tone="light" index={6} />
      <Spray corner="tl" preset="band" tone="light" seed={3} index={7} />
      <div className="wrap">
        <SectionHead eyebrow={site.rsvpDeadlineLabel}>Kindly reply</SectionHead>
        <ReplyHelp />
        <ol className="ways">
          <li>
            <span className="eyebrow">By text or email</span>
            <p>Tap the link we sent you.</p>
          </li>
          <li>
            <span className="eyebrow">From your invitation</span>
            <p>Scan the code on your card.</p>
          </li>
          <li>
            <span className="eyebrow">By mail</span>
            <p>Send back the reply card.</p>
          </li>
        </ol>
        <p className="ways-note">
          <span className="line">Please reply {by}.</span>
          <span className="line">Lost your invitation? Just ask us.</span>
        </p>
      </div>
    </section>
  );
}
