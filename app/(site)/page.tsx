import { site } from "@/content/site";
import { googleCalendarUrl, outlookCalendarUrl } from "@/lib/calendar";
import AddToCalendar from "@/components/AddToCalendar";
import Countdown from "@/components/Countdown";
import HeroShell from "@/components/HeroShell";
import InviteRedirect from "@/components/InviteRedirect";
import LivePanel from "@/components/LivePanel";
import Names from "@/components/Names";
import Spray from "@/components/Spray";

const { names, invitation: inv } = site;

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
          <Names first={names.first} second={names.second} />
          <div className="rule"><i /></div>
          <p className="lead">{inv.request}</p>
          <div className="datebox">
            {inv.date}<small><span>{inv.time}</span><i> · </i><span>{inv.city}</span></small>
          </div>
          <AddToCalendar options={CALENDARS} />
        </div>
      </HeroShell>

      <Countdown target={site.ceremonyStart} />

    </>
  );
}
