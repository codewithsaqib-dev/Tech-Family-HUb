"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { PublicStats } from "@/types";

const format = (n: number): string => new Intl.NumberFormat("en-PK").format(n);

/** Live member/city/field counts for the home hero. Hidden until data arrives. */
export function StatsRow() {
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    let active = true;
    api.stats
      .public()
      .then((s) => active && setStats(s))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!stats || stats.members === 0) return null;

  const items = [
    { value: stats.members, label: "members" },
    { value: stats.cities, label: "cities" },
    { value: stats.fields, label: "tech fields" },
  ];

  return (
    <dl className="mt-6 flex flex-wrap gap-2">
      {items.map((item) => (
        <div key={item.label} className="tag gap-1.5 px-3 py-1.5 text-[13px]">
          <dt className="sr-only">{item.label}</dt>
          <dd className="flex gap-1.5">
            <span className="font-heading font-semibold text-white">
              {format(item.value)}
            </span>
            <span className="text-muted">{item.label}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
