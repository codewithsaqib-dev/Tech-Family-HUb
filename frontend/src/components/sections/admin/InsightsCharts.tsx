"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { FIELD_LABEL, OPPORTUNITY_TYPE_LABEL } from "@/lib/constants";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import type { CountItem, FieldKey, Insights, OpportunityType } from "@/types";

function dayLabel(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

/** One series, one hue: daily sign-ups. Each bar has a hover/focus tooltip; a table view sits under it. */
export function JoinsChart({ days }: { days: Insights["joins_by_day"] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const [active, setActive] = useState<number | null>(null);
  const shown = active === null ? null : days[active];
  return (
    <div>
      <div className="mb-2 h-5 text-xs text-ink" aria-live="polite">
        {shown ? (
          <>
            <strong className="text-white">{shown.count}</strong> joined on{" "}
            {dayLabel(shown.day)}
          </>
        ) : (
          <span className="text-muted">Hover or tap a bar to see the day</span>
        )}
      </div>
      <div className="relative h-40 border-b border-line">
        {/* recessive grid: half and full height */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 border-t border-dashed border-white/5"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/5"
        />
        <span
          aria-hidden="true"
          className="absolute -top-2 right-0 text-[10px] text-muted"
        >
          {max}
        </span>
        {/* SVG attributes carry the data-driven sizes (no inline styles). */}
        <svg
          viewBox={`0 0 ${days.length * 10} 100`}
          preserveAspectRatio="none"
          className="relative h-full w-full"
          aria-hidden="true"
        >
          {days.map((d, i) => {
            const h = d.count === 0 ? 1.5 : Math.max(3, (d.count / max) * 100);
            return (
              <rect
                key={d.day}
                x={i * 10 + 1}
                y={100 - h}
                width={8}
                height={h}
                rx={1.5}
                className={
                  active === i
                    ? "fill-white"
                    : d.count === 0
                      ? "fill-electric/25"
                      : "fill-electric"
                }
              />
            );
          })}
        </svg>
        {/* Invisible hit targets, one per day, larger than the bars (hover, focus, tap). */}
        <ol
          className="absolute inset-0 flex"
          aria-label="Members joined per day, last 30 days"
        >
          {days.map((d, i) => (
            <li key={d.day} className="h-full flex-1">
              <button
                type="button"
                aria-label={`${dayLabel(d.day)}: ${d.count} joined`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
                className="h-full w-full rounded-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
              />
            </li>
          ))}
        </ol>
      </div>
      <div
        className="mt-1 flex justify-between text-[11px] text-muted"
        aria-hidden="true"
      >
        <span>{dayLabel(days[0]!.day)}</span>
        <span>{dayLabel(days[days.length - 1]!.day)}</span>
      </div>
      <details className="mt-3 text-xs text-muted">
        <summary className="cursor-pointer">Show as table</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>
              <th scope="col" className="py-1 font-medium">
                Day
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Joined
              </th>
            </tr>
          </thead>
          <tbody>
            {days
              .filter((d) => d.count > 0)
              .map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="py-1 text-ink">{dayLabel(d.day)}</td>
                  <td className="py-1 text-right text-ink">{d.count}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** Ranked horizontal bars: label above, thin bar, value at the end. */
export function RankedBars({ items, label }: { items: CountItem[]; label: string }) {
  if (items.length === 0)
    return <p className="text-sm text-muted">No data yet.</p>;
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ul className="space-y-3" aria-label={label}>
      {items.map((i) => (
        <li key={i.label} title={`${i.label}: ${i.count}`}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate text-ink">{i.label}</span>
            <span className="text-white tabular-nums">{i.count}</span>
          </div>
          <svg className="h-2 w-full" aria-hidden="true">
            <rect width="100%" height="8" rx="4" className="fill-white/5" />
            <rect
              width={`${(i.count / max) * 100}%`}
              height="8"
              rx="4"
              className="fill-electric"
            />
          </svg>
        </li>
      ))}
    </ul>
  );
}

/** #21: admin graphs. */
export function InsightsCharts() {
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.admin
      .insights()
      .then(setData)
      .catch((err: unknown) => setError(errorMessage(err)));
  }, []);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <div className="skeleton h-64 rounded-card" />;

  const fields = data.top_fields.map((f) => ({
    label: FIELD_LABEL[f.label as FieldKey] ?? f.label,
    count: f.count,
  }));
  const types = data.opportunities_by_type.map((t) => ({
    label: OPPORTUNITY_TYPE_LABEL[t.label as OpportunityType] ?? t.label,
    count: t.count,
  }));

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      <Card as="section" aria-labelledby="ins-joins" className="lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <h2
            id="ins-joins"
            className="font-heading text-lg font-semibold text-white"
          >
            New members, last 30 days
          </h2>
          <p className="text-sm text-muted">
            <strong className="text-2xl font-semibold text-white">
              {data.joined_last_30_days}
            </strong>{" "}
            in 30 days ·{" "}
            <strong className="text-white">{data.joined_last_7_days}</strong>{" "}
            this week
          </p>
        </div>
        <JoinsChart days={data.joins_by_day} />
      </Card>
      <Card as="section" aria-labelledby="ins-cities">
        <h2
          id="ins-cities"
          className="mb-4 font-heading text-lg font-semibold text-white"
        >
          Top cities
        </h2>
        <RankedBars items={data.top_cities} label="Members by city" />
      </Card>
      <Card as="section" aria-labelledby="ins-fields">
        <h2
          id="ins-fields"
          className="mb-4 font-heading text-lg font-semibold text-white"
        >
          Top fields
        </h2>
        <RankedBars items={fields.slice(0, 8)} label="Members by field" />
      </Card>
      <Card as="section" aria-labelledby="ins-types" className="lg:col-span-2">
        <h2
          id="ins-types"
          className="mb-4 font-heading text-lg font-semibold text-white"
        >
          Opportunities by type (all time)
        </h2>
        <RankedBars items={types} label="Opportunities by type" />
      </Card>
    </div>
  );
}
