"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { jobsApi } from "@/lib/endpoints/jobs";
import { salaryText } from "@/lib/jobs";
import type { Opportunity } from "@/types";
import { Card } from "@/components/ui/Card";

/** #23 "Jobs for you" on the member dashboard, by the member's fields. */
export function JobsForYou() {
  const [items, setItems] = useState<Opportunity[] | null>(null);
  useEffect(() => {
    jobsApi.forMe().then(setItems).catch(() => setItems([]));
  }, []);
  if (!items) return null;
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-heading text-base font-semibold text-white">Jobs for you</h2>
        <Link href="/opportunities" className="text-sm text-electric hover:underline">All opportunities</Link>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted">No open jobs in your fields right now. Add more fields in Edit profile.</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((o) => (
            <li key={o.id} className="py-2">
              <Link href={`/opportunities/${o.id}`} className="block hover:underline">
                <p className="text-sm text-white">{o.title}</p>
                <p className="text-xs text-muted">{[o.company_name, o.location, salaryText(o)].filter(Boolean).join(" · ")}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
