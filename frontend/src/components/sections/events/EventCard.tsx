import Link from "next/link";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { fileUrl } from "@/lib/api";
import type { EventItem } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export const EVENT_KIND: Record<string, string> = { session: "Online session", workshop: "Workshop", webinar: "Webinar", hackathon: "Hackathon", meetup: "Meetup" };

export function eventDate(e: Pick<EventItem, "starts_at" | "ends_at">): string {
  const s = new Date(e.starts_at);
  const end = new Date(e.ends_at);
  const day = s.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const t = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return s.toDateString() === end.toDateString() ? `${day}, ${t(s)} - ${t(end)}` : `${day} - ${end.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}

export function EventCard({ e }: { e: EventItem }) {
  return (
    <Card as="article" lift className="flex h-full flex-col">
      {e.cover_id && (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded cover
        <img src={fileUrl(e.cover_id)} alt="" loading="lazy" className="-mx-1 -mt-1 mb-3 aspect-video w-[calc(100%+0.5rem)] rounded-tile object-cover" />
      )}
      <div className="flex flex-wrap gap-1.5">
        <Badge tone="blue">{EVENT_KIND[e.kind]}</Badge>
        {e.status === "cancelled" && <Badge tone="danger">Cancelled</Badge>}
        {e.status === "draft" && <Badge>Draft</Badge>}
        {e.me?.status === "registered" && <Badge tone="success">Registered</Badge>}
        {e.is_full && <Badge>Full</Badge>}
      </div>
      <h2 className="mt-2 font-heading text-base font-semibold text-white"><Link href={`/events/${e.slug}`} className="hover:underline">{e.title}</Link></h2>
      <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-ink"><CalendarDays aria-hidden="true" className="h-4 w-4 text-electric" />{eventDate(e)}</p>
      <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-ink"><MapPin aria-hidden="true" className="h-4 w-4 text-electric" />{e.location}</p>
      <p className="mt-auto inline-flex items-center gap-1.5 pt-3 text-xs text-muted"><Users aria-hidden="true" className="h-3.5 w-3.5" />{e.registered}{e.capacity ? ` / ${e.capacity}` : ""} registered</p>
    </Card>
  );
}
