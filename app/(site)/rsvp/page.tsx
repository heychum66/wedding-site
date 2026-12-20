import type { Metadata } from "next";
import { site } from "@/content/site";
import FindInvite from "@/components/FindInvite";
import ReplyHelp from "@/components/ReplyHelp";
import SectionHead from "@/components/SectionHead";
import Spray from "@/components/Spray";

export const metadata: Metadata = { title: "RSVP · Evan & Remy" };

const by = site.rsvpDeadlineLabel.replace(/^By/, "by");

/** Every invitation is on paper: the QR code on it lands here, and the guest's code opens their own reply. */
export default function RsvpPage() {
  return (
    <section className="s rsvp-sec" id="rsvp">
      <Spray corner="br" preset="band" tone="light" index={6} />
      <Spray corner="tl" preset="band" tone="light" seed={3} index={7} />
      <div className="wrap">
        <SectionHead eyebrow={site.rsvpDeadlineLabel}>Kindly reply</SectionHead>
        <ReplyHelp />
        <p className="find-lead">
          <span className="line">Your code is on your invitation.</span>
        </p>
        <FindInvite />
        <p className="ways-note">
          <span className="line">Or send back the reply card.</span>
          <span className="line">Please reply {by}.</span>
          <span className="line">Lost your code? Just ask us.</span>
        </p>
      </div>
    </section>
  );
}
