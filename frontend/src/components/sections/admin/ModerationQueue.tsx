"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { adminOpsApi, type QueueItem } from "@/lib/endpoints/adminOps";
import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/Card";

const LABEL: Record<string, [string, string]> = {
  jobs: ["new job", "new jobs"],
  client_projects: ["client project", "client projects"],
  companies: ["company to verify", "companies to verify"],
  job_reports: ["job report", "job reports"],
  message_reports: ["message report", "message reports"],
  tests: ["skill test", "skill tests"],
  posts: ["community post", "community posts"],
  content_reports: ["community report", "community reports"],
  mentors: ["mentor request", "mentor requests"],
  ambassadors: ["ambassador request", "ambassador requests"],
  contact_messages: ["contact message", "contact messages"],
};

/** #107 one place that shows everything waiting for review, e.g. "3 new jobs, 2 tests, 1 report". */
export function ModerationQueue() {
  const [items, setItems] = useState<QueueItem[] | null>(null);
  useEffect(() => { adminOpsApi.queue().then(setItems).catch(() => setItems([])); }, []);
  if (!items) return null;
  const waiting = items.filter((i) => i.count > 0);
  const total = waiting.reduce((n, i) => n + i.count, 0);
  return (
    <section aria-labelledby="queue-h" className="mb-8">
      <h2 id="queue-h" className="mb-3 font-heading text-lg font-semibold text-white">
        Waiting for you {total > 0 && <span className="text-electric">({total})</span>}
      </h2>
      {waiting.length === 0 ? (
        <Card className="flex items-center gap-3 text-sm text-ink"><CheckCircle2 aria-hidden="true" className="h-5 w-5 text-emerald-400" />All caught up. Nothing is waiting for review.</Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {waiting.map((i) => {
            const [one, many] = LABEL[i.key] ?? [i.key, i.key];
            return (
              <li key={i.key}>
                <Link href={i.href} className={cn("glass-card flex h-full items-center gap-3 p-4 transition hover:border-electric/50")}>
                  <span className="font-heading text-2xl font-bold text-white tabular-nums">{i.count}</span>
                  <span className="text-sm text-ink">{i.count === 1 ? one : many}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
