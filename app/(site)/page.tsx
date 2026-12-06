import { site } from "@/content/site";
import { googleCalendarUrl, outlookCalendarUrl } from "@/lib/calendar";
import { dateFull, weekday } from "@/lib/dates";
import AddToCalendar from "@/components/AddToCalendar";
import Countdown from "@/components/Countdown";
import HeroShell from "@/components/HeroShell";
import InviteRedirect from "@/components/InviteRedirect";
import LivePanel from "@/components/LivePanel";
import Names from "@/components/Names";
import Spray from "@/components/Spray";

const { names } = site;

const CALENDARS = [
  { label: "Apple Calendar", href: "/api/calendar.ics", download: "evan-and-remy.ics" },
  { label: "Google Calendar", href: googleCalendarUrl },
  { label: "Outlook", href: outlookCalendarUrl },
];


export default function Home() {
  return (
    <>
      <InviteRedirect />
      <LivePanel />

      <HeroShell>
        <Spray corner="tl" preset="hero-big" index={0} />
        <Spray corner="tr" preset="hero-big" seed={7} index={1} />
        <Spray corner="bl" preset="hero-small" index={2} />
        <Spray corner="br" preset="hero-small" seed={11} index={3} />
        <div className="wrap">
          <div className="meta"><span className="eyebrow">Together with their families</span></div>
          <div className="rule"><i /></div>
          <Names first={names.first} second={names.second} />
          <div className="rule"><i /></div>
          <p className="lead">request the pleasure of your company at their wedding</p>
          <div className="datebox">
            {dateFull}<small><span>{weekday}</span><i> · </i><span>Pittsburgh, Pennsylvania</span></small>
          </div>
          <AddToCalendar options={CALENDARS} />
        </div>
      </HeroShell>

      <Countdown target={site.ceremonyStart} />

    </>
  );
}
