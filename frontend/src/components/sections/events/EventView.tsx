"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, CalendarPlus, Download, MapPin, PlayCircle, Video } from "lucide-react";
import { eventsApi } from "@/lib/endpoints/events";
import { errorMessage, fileUrl } from "@/lib/api";
import { downloadText } from "@/lib/format";
import { useAuth } from "@/hooks/useAuth";
import type { EventItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { ShareButtons } from "@/components/sections/opportunities/ShareButtons";
import { googleCalendarUrl, icsFile } from "@/components/sections/events/calendar";
import { EVENT_KIND, eventDate } from "@/components/sections/events/EventCard";
import { HackathonPanel } from "@/components/sections/events/HackathonPanel";
import { QrImage } from "@/components/sections/events/QrImage";

export function EventView({ slug }: { slug: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [e, setE] = useState<EventItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => eventsApi.get(slug).then(setE).catch((x) => setError(errorMessage(x))), [slug]);
  useEffect(() => { void load(); }, [load, user?.id]);

  if (error && !e) return <Alert tone="error">{error}</Alert>;
  if (!e) return <Spinner />;
  const url = typeof window !== "undefined" ? window.location.href : "";
  const registered = e.me?.status === "registered";
  const past = new Date(e.ends_at) < new Date();

  const act = async (fn: () => Promise<EventItem>) => {
    if (!user) return router.push(`/login?next=/events/${slug}`);
    setBusy(true);
    setError(null);
    try { setE(await fn()); } catch (x) { setError(errorMessage(x)); } finally { setBusy(false); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <Card>
          {e.cover_id && (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded cover
            <img src={fileUrl(e.cover_id)} alt="" className="mb-5 aspect-video w-full rounded-tile object-cover" />
          )}
          <div className="flex flex-wrap gap-1.5"><Badge tone="blue">{EVENT_KIND[e.kind]}</Badge>{e.status === "cancelled" && <Badge tone="danger">Cancelled</Badge>}</div>
          <h1 className="mt-3 font-heading text-2xl font-bold text-white md:text-3xl">{e.title}</h1>
          <p className="mt-3 inline-flex items-center gap-2 text-ink"><CalendarDays aria-hidden="true" className="h-4 w-4 text-electric" />{eventDate(e)}</p>
          <p className="mt-1 inline-flex items-center gap-2 text-ink"><MapPin aria-hidden="true" className="h-4 w-4 text-electric" />{e.location}</p>
          <div className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-ink">{e.description}</div>
          {e.recording_url && <a href={e.recording_url} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm mt-5"><PlayCircle aria-hidden="true" className="h-4 w-4" /> Watch the recording</a>}
        </Card>
        {e.kind === "hackathon" && <HackathonPanel event={e} />}
        {e.gallery_ids.length > 0 && (
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Photos</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {e.gallery_ids.map((id) => (
                <li key={id}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- event photo */}
                  <a href={fileUrl(id)} target="_blank" rel="noreferrer"><img src={fileUrl(id)} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-tile object-cover" /></a>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      <aside className="space-y-4">
        <Card className="space-y-3">
          <p className="text-sm text-muted">{e.registered}{e.capacity ? ` / ${e.capacity}` : ""} registered</p>
          {error && <Alert tone="error">{error}</Alert>}
          {e.status === "published" && !past && (registered ? (
            <>
              <Alert tone="success">You are registered{e.me?.role === "volunteer" ? " as a volunteer" : ""}.</Alert>
              {e.online_link && <a href={e.online_link} target="_blank" rel="noreferrer" className="btn btn-primary w-full"><Video aria-hidden="true" className="h-4 w-4" /> Join online</a>}
              <Button variant="ghost" size="sm" loading={busy} onClick={() => act(() => eventsApi.cancel(slug))}>Cancel my registration</Button>
            </>
          ) : (
            <>
              <Button fullWidth loading={busy} disabled={e.is_full} onClick={() => act(() => eventsApi.register(slug))}>{e.is_full ? "Event is full" : "Register (free)"}</Button>
              {e.volunteers_needed && <Button fullWidth variant="outline" loading={busy} onClick={() => act(() => eventsApi.register(slug, "volunteer", window.prompt("How can you help? (optional)") ?? undefined))}>Volunteer</Button>}
            </>
          ))}
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <a className="btn btn-outline btn-sm" href={googleCalendarUrl(e, url)} target="_blank" rel="noreferrer"><CalendarPlus aria-hidden="true" className="h-4 w-4" /> Google Calendar</a>
            <Button size="sm" variant="ghost" onClick={() => downloadText(`${e.slug}.ics`, icsFile(e, url), "text/calendar")}><Download aria-hidden="true" className="h-4 w-4" /> .ics</Button>
          </div>
        </Card>
        {registered && e.me && (
          <Card className="text-center">
            <p className="mb-3 text-sm text-muted">Show this at the door</p>
            <div className="flex justify-center"><QrImage value={`THF-${e.me.checkin_code}`} label={`Check-in code ${e.me.checkin_code}`} /></div>
            <p className="mt-2 font-mono text-sm text-white">{e.me.checkin_code}</p>
            {e.me.checked_in_at && <p className="mt-2 text-xs text-emerald-300">Checked in</p>}
          </Card>
        )}
        {e.me?.certificate_code && (
          <Card><Link href={`/certificates/${e.me.certificate_code}`} className="btn btn-primary w-full">View my certificate</Link></Card>
        )}
        <Card><ShareButtons url={url} title={e.title} /></Card>
      </aside>
    </div>
  );
}
