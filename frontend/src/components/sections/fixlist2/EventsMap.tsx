"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ExternalLink, LocateFixed, MapPinned } from "lucide-react";
import { featuresApi } from "@/lib/endpoints/fixlist2";
import { FIELDS, FIELD_LABEL } from "@/lib/constants";
import { PK_CITIES, PK_OUTLINE } from "@/lib/pkCities";
import { cn } from "@/lib/cn";
import { useAuth } from "@/hooks/useAuth";
import type { EventPin } from "@/types/fixlist2";
import type { FieldKey } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { EVENT_KIND } from "@/components/sections/events/EventCard";

// The same schematic map as the jobs map (#70).
const K = 30;
const x = (lon: number) => (lon - 60.5) * K;
const y = (lat: number) => (37.6 - lat) * K;
const OUTLINE = PK_OUTLINE.map(([lon, lat]) => `${x(lon).toFixed(1)},${y(lat).toFixed(1)}`).join(" ");

const RANGES = [
  { value: "30", label: "Next 30 days" },
  { value: "90", label: "Next 3 months" },
  { value: "365", label: "Next 12 months" },
];

function km(a: [number, number], b: [number, number]): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Fix List 2 #27: every upcoming event on one map of Pakistan, with city pins: our own events and ones admins
 *  add from outside. Filter by city, field and date, and "events near me". */
export function EventsMap() {
  const { user } = useAuth();
  const [pins, setPins] = useState<EventPin[] | null>(null);
  const [field, setField] = useState("");
  const [range, setRange] = useState("90");
  const [city, setCity] = useState("");
  const [here, setHere] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    setPins(null);
    featuresApi.eventsMap({ field: field || undefined }).then((all) => {
      const until = Date.now() + Number(range) * 86400000;
      setPins(all.filter((p) => new Date(p.starts_at).getTime() <= until));
    }).catch(() => setPins([]));
  }, [field, range]);

  const byCity = useMemo(() => {
    const m = new Map<string, EventPin[]>();
    for (const p of pins ?? []) {
      const key = p.city.trim().toLowerCase();
      m.set(key, [...(m.get(key) ?? []), p]);
    }
    return m;
  }, [pins]);

  if (!pins) return <Spinner />;
  const cities = [...byCity.keys()].sort();
  const max = Math.max(1, ...[...byCity.values()].map((l) => l.length));
  const shown = city ? byCity.get(city) ?? [] : pins;

  // "Near me": the browser's location, or the city in the member's profile.
  const origin = here ?? (user?.profile?.city ? PK_CITIES[user.profile.city.toLowerCase()] ?? null : null);
  const near = origin
    ? [...pins]
        .filter((p) => PK_CITIES[p.city.toLowerCase()])
        .map((p) => ({ p, d: km(origin, PK_CITIES[p.city.toLowerCase()]!) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 5)
    : [];

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setHere([pos.coords.longitude, pos.coords.latitude]); setLocating(false); },
      () => setLocating(false),
      { maximumAge: 600000, timeout: 10000 },
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Select id="em-city" aria-label="City" value={city} onChange={(e) => setCity(e.target.value)} placeholder="All cities"
          options={cities.map((c) => ({ value: c, label: byCity.get(c)![0]!.city }))} />
        <Select id="em-field" aria-label="Field" value={field} onChange={(e) => setField(e.target.value)} placeholder="All fields" options={FIELDS} />
        <Select id="em-range" aria-label="When" value={range} onChange={(e) => setRange(e.target.value)} options={RANGES} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          {pins.length === 0 ? (
            <EmptyState icon={MapPinned} title="No events in these dates" text="Try another field or a longer time." />
          ) : (
            <svg viewBox="0 0 530 430" role="img" aria-labelledby="em-title" className="h-auto w-full">
              <title id="em-title">Upcoming tech events by city in Pakistan</title>
              <polygon points={OUTLINE} className="fill-white/5 stroke-line" strokeWidth={1.5} />
              {cities.map((c) => {
                const pos = PK_CITIES[c];
                if (!pos) return null;
                const n = byCity.get(c)!.length;
                const r = 6 + 12 * Math.sqrt(n / max);
                const active = hover === c || city === c;
                const label = byCity.get(c)![0]!.city;
                return (
                  <g key={c} role="button" tabIndex={0} aria-label={`${label}: ${n} event${n === 1 ? "" : "s"}`} className="cursor-pointer"
                    onClick={() => setCity(city === c ? "" : c)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setCity(city === c ? "" : c)}
                    onMouseEnter={() => setHover(c)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(c)} onBlur={() => setHover(null)}>
                    <circle cx={x(pos[0])} cy={y(pos[1])} r={r + 6} className="fill-transparent" />
                    <circle cx={x(pos[0])} cy={y(pos[1])} r={r} className={active ? "fill-sunset stroke-midnight" : "fill-electric/80 stroke-midnight"} strokeWidth={2} />
                    {(active || n === max) && (
                      <text x={x(pos[0]) + r + 4} y={y(pos[1]) + 4} className="fill-white text-[12px] font-semibold">{label} · {n}</text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
          <p className="mt-2 text-xs text-muted">Schematic map. Bigger dot = more events. Click a city to see its events.</p>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-heading text-sm font-semibold text-white">Events near me</h2>
            <Button size="sm" variant="ghost" onClick={locate} loading={locating} aria-label="Use my location">
              <LocateFixed aria-hidden="true" className="h-4 w-4" />
            </Button>
          </div>
          {!origin ? (
            <p className="text-sm text-muted">Press the location button, or log in with your city in your profile.</p>
          ) : near.length === 0 ? (
            <p className="text-sm text-muted">No events with a known city yet.</p>
          ) : (
            <ul className="space-y-2">
              {near.map(({ p, d }) => (
                <li key={p.slug}>
                  <Link href={`/events/${p.slug}`} className="block text-sm text-white hover:underline">{p.title}</Link>
                  <p className="text-xs text-muted">{p.city} · about {Math.round(d)} km · {new Date(p.starts_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <section aria-labelledby="em-list">
        <h2 id="em-list" className="mb-3 font-heading text-lg font-semibold text-white">
          {city ? `Events in ${byCity.get(city)?.[0]?.city ?? city}` : "All upcoming events"} ({shown.length})
          {city && <button type="button" className="text-link ms-3 text-sm font-normal" onClick={() => setCity("")}>Show all</button>}
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map((p) => (
            <li key={p.slug}>
              <Card className={cn("h-full")}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="blue">{EVENT_KIND[p.kind as keyof typeof EVENT_KIND] ?? p.kind}</Badge>
                  {p.is_ours ? <Badge tone="verified">Tech Family Hub</Badge> : <Badge tone="success">By {p.organizer}</Badge>}
                  {p.field && <span className="text-xs text-muted">{FIELD_LABEL[p.field as FieldKey] ?? p.field}</span>}
                </div>
                <Link href={`/events/${p.slug}`} className="mt-2 block font-heading text-base font-semibold text-white hover:underline">{p.title}</Link>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                  <CalendarDays aria-hidden="true" className="h-4 w-4" />
                  {new Date(p.starts_at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {p.city}
                </p>
                {p.external_url && (
                  <a href={p.external_url} target="_blank" rel="noopener noreferrer" className="text-link mt-2 inline-flex items-center gap-1 text-sm">
                    Organizer&apos;s page <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                  </a>
                )}
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
