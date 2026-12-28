import type { EventItem } from "@/types/phase3";

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** #85 "Add to Google Calendar" link. */
export function googleCalendarUrl(e: EventItem, url: string): string {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${stamp(e.starts_at)}/${stamp(e.ends_at)}`,
    details: `${e.description.slice(0, 800)}\n\n${url}`,
    location: e.location,
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** .ics file for Outlook / Apple Calendar. */
export function icsFile(e: EventItem, url: string): string {
  const esc = (t: string) => t.replace(/[\\,;]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tech Family Hub//Events//EN", "BEGIN:VEVENT",
    `UID:${e.id}@techfamilyhub.com`, `DTSTAMP:${stamp(new Date().toISOString())}`, `DTSTART:${stamp(e.starts_at)}`, `DTEND:${stamp(e.ends_at)}`,
    `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.location)}`, `DESCRIPTION:${esc(`${e.description.slice(0, 800)}\n${url}`)}`, `URL:${url}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}
