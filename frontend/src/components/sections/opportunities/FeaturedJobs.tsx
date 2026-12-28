"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { jobsApi } from "@/lib/endpoints/jobs";
import { salaryText } from "@/lib/jobs";
import type { Opportunity } from "@/types";
import { Card } from "@/components/ui/Card";

/** #69 featured (pinned) jobs on top of the list. */
export function FeaturedJobs() {
  const [items, setItems] = useState<Opportunity[]>([]);
  useEffect(() => {
    jobsApi.featured().then(setItems).catch(() => undefined);
  }, []);
  if (!items.length) return null;
  return (
    <div className="mb-8">
      <h2 className="mb-3 inline-flex items-center gap-1.5 font-heading text-sm font-semibold uppercase tracking-wide text-sunset">
        <Star aria-hidden="true" className="h-4 w-4" /> Featured
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((o) => (
          <li key={o.id}>
            <Card lift className="border-sunset/40">
              <Link href={`/opportunities/${o.id}`} className="block">
                <p className="font-medium text-white">{o.title}</p>
                <p className="text-sm text-muted">{o.company_name} · {o.location}</p>
                {salaryText(o) && <p className="mt-1 text-xs text-ink">{salaryText(o)}</p>}
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
