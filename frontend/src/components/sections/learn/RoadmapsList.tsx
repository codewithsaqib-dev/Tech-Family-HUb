"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Map } from "lucide-react";
import { contentApi } from "@/lib/endpoints/content";
import { useAuth } from "@/hooks/useAuth";
import type { RoadmapItem } from "@/types/phase3";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";

export function RoadmapsList() {
  const { user } = useAuth();
  const [items, setItems] = useState<RoadmapItem[] | null>(null);
  useEffect(() => { contentApi.roadmaps().then(setItems).catch(() => setItems([])); }, [user?.id]);
  if (!items) return <Spinner />;
  if (!items.length) return <EmptyState icon={Map} title="No roadmaps yet" text="Step-by-step learning paths are coming soon." />;
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {items.map((r) => {
        const pct = r.steps.length ? Math.round((r.done.length * 100) / r.steps.length) : 0;
        return (
          <li key={r.id}>
            <Card lift className="flex h-full flex-col">
              <h2 className="font-heading font-semibold text-white"><Link href={`/learn/roadmaps/${r.slug}`} className="hover:underline">{r.title}</Link></h2>
              <p className="mt-1 line-clamp-3 text-sm text-ink">{r.description}</p>
              <p className="mt-auto pt-3 text-xs text-muted">{r.steps.length} steps · {r.learners} learners</p>
              {user && r.done.length > 0 && <progress className="progress mt-2" value={pct} max={100} aria-label={`${pct}% done`} />}
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
