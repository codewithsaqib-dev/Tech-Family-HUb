"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPinned } from "lucide-react";
import { jobsApi } from "@/lib/endpoints/jobs";
import { PK_CITIES, PK_OUTLINE } from "@/lib/pkCities";
import type { CityCount } from "@/types/phase3";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";

const K = 30;
const x = (lon: number) => (lon - 60.5) * K;
const y = (lat: number) => (37.6 - lat) * K;
const OUTLINE = PK_OUTLINE.map(([lon, lat]) => `${x(lon).toFixed(1)},${y(lat).toFixed(1)}`).join(" ");

/** #70 jobs by city on a map of Pakistan. Every dot is a link; the same data is in the table below. */
export function JobsMap() {
  const [items, setItems] = useState<CityCount[] | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => {
    jobsApi.cities().then(setItems).catch(() => setItems([]));
  }, []);
  if (!items) return <Spinner />;
  if (!items.length) return <EmptyState icon={MapPinned} title="No on-site jobs right now" text="Remote jobs are not shown on the map." />;
  const max = Math.max(...items.map((c) => c.jobs));
  const placed = items.filter((c) => PK_CITIES[c.city.toLowerCase()]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <svg viewBox="0 0 530 430" role="img" aria-labelledby="map-title" className="h-auto w-full">
          <title id="map-title">Live on-site jobs by city in Pakistan</title>
          <polygon points={OUTLINE} className="fill-white/5 stroke-line" strokeWidth={1.5} />
          {placed.map((c) => {
            const [lon, lat] = PK_CITIES[c.city.toLowerCase()]!;
            const r = 5 + 13 * Math.sqrt(c.jobs / max);
            const active = hover === c.city;
            return (
              <Link key={c.city} href={`/opportunities?city=${encodeURIComponent(c.city)}`} aria-label={`${c.city}: ${c.jobs} jobs`}>
                <g onMouseEnter={() => setHover(c.city)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(c.city)} onBlur={() => setHover(null)}>
                  <circle cx={x(lon)} cy={y(lat)} r={r + 6} className="fill-transparent" />
                  <circle cx={x(lon)} cy={y(lat)} r={r} className={active ? "fill-sunset stroke-midnight" : "fill-electric/80 stroke-midnight"} strokeWidth={2} />
                  {(active || c.jobs === max) && (
                    <text x={x(lon) + r + 4} y={y(lat) + 4} className="fill-white text-[12px] font-semibold">{c.city} · {c.jobs}</text>
                  )}
                </g>
              </Link>
            );
          })}
        </svg>
        <p className="mt-2 text-xs text-muted">Schematic map. Bigger dot = more jobs. Click a city to see its jobs.</p>
      </Card>
      <Card>
        <h2 className="mb-3 font-heading text-sm font-semibold text-white">Jobs by city</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-normal">City</th><th className="py-1 text-right font-normal">Open jobs</th></tr></thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.city} className="border-t border-line">
                <td className="py-1.5"><Link href={`/opportunities?city=${encodeURIComponent(c.city)}`} className="text-electric hover:underline">{c.city}</Link></td>
                <td className="py-1.5 text-right tabular-nums text-white">{c.jobs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
