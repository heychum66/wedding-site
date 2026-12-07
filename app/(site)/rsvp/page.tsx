import type { Metadata } from "next";
import { site } from "@/content/site";
import FindInvite from "@/components/FindInvite";
import SectionHead from "@/components/SectionHead";
import Spray from "@/components/Spray";

export const metadata: Metadata = { title: "RSVP · Evan & Remy" };

export default function RsvpPage() {
  return (
    <section className="s rsvp-sec" id="rsvp">
      <Spray corner="br" preset="band" tone="light" index={6} />
      <Spray corner="tl" preset="band" tone="light" seed={3} index={7} />
      <div className="wrap">
        <SectionHead eyebrow={site.rsvpDeadlineLabel}>Kindly reply</SectionHead>
        <div className="rsvp">
          <div className="pitch">
            <p>Let&apos;s find your invitation.</p>
            <p className="fine">
              <span className="line">It&apos;s in the text we sent you.</span>
              <span className="line">No link handy? Find it here.</span>
            </p>
            <p className="fine">You can update your reply {site.rsvpDeadlineLabel.replace(/^By/, "until")}.</p>
          </div>
          <div>
            <FindInvite />
          </div>
        </div>
      </div>
    </section>
  );
}
