"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { jobsApi } from "@/lib/endpoints/jobs";
import type { Opportunity } from "@/types";
import { Card } from "@/components/ui/Card";

/** #67 similar jobs on each job page. */
export function SimilarJobs({ id }: { id: string }) {
  const [items, setItems] = useState<Opportunity[]>([]);
  useEffect(() => {
    jobsApi.similar(id).then(setItems).catch(() => undefined);
  }, [id]);
  if (!items.length) return null;
  return (
    <Card>
      <h2 className="mb-3 font-heading text-sm font-semibold text-white">Similar opportunities</h2>
      <ul className="space-y-3">
        {items.map((o) => (
          <li key={o.id}>
            <Link href={`/opportunities/${o.id}`} className="block hover:underline">
              <p className="text-sm text-white">{o.title}</p>
              <p className="text-xs text-muted">{o.company_name} · {o.location}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
