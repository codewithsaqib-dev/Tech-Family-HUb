"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { formatDate } from "@/lib/format";
import type { ClientProjectItem, GigItem } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { budgetText, money } from "@/components/sections/freelance/format";

/** Admin: approve client projects (#95) and hide services that break the rules (#97). */
export function AdminFreelance() {
  const [pending, setPending] = useState<ClientProjectItem[] | null>(null);
  const [gigs, setGigs] = useState<GigItem[] | null>(null);
  const load = () => {
    freelanceApi.projects({ status: "pending" }).then(setPending).catch(() => setPending([]));
    freelanceApi.gigs().then(setGigs).catch(() => setGigs([]));
  };
  useEffect(load, []);
  const review = async (p: ClientProjectItem, approve: boolean) => {
    const reason = approve ? undefined : window.prompt("What should the client fix?") ?? undefined;
    if (!approve && !reason) return;
    await freelanceApi.reviewProject(p.id, approve, reason);
    load();
  };
  return (
    <>
      <DashboardHeader title="Freelance" text="Check client projects before they go live, and keep services safe." />
      <section aria-labelledby="pp-h" className="mb-10">
        <h2 id="pp-h" className="mb-3 font-heading text-lg font-semibold text-white">Projects waiting for review</h2>
        {!pending ? <Spinner /> : pending.length === 0 ? <p className="text-sm text-muted">Nothing waiting.</p> : (
          <ul className="space-y-3">
            {pending.map((p) => (
              <li key={p.id}>
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-white"><Link href={`/freelance/projects/${p.id}`} className="hover:underline">{p.title}</Link></p>
                      <p className="text-xs text-muted">{p.client.full_name} ({p.client.role}) · {budgetText(p.budget_min, p.budget_max)} · {formatDate(p.created_at)}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => review(p, true)}>Approve</Button>
                      <Button size="sm" variant="outline" onClick={() => review(p, false)}>Ask for changes</Button>
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm text-ink">{p.description}</p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="gg-h">
        <h2 id="gg-h" className="mb-3 font-heading text-lg font-semibold text-white">Live services</h2>
        {!gigs ? <Spinner /> : gigs.length === 0 ? <p className="text-sm text-muted">No services yet.</p> : (
          <ul className="space-y-2">
            {gigs.map((g) => (
              <li key={g.id}>
                <Card className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-white"><Link href={`/freelance/gigs/${g.id}`} className="hover:underline">{g.title}</Link> <Badge>{money(g.price)}</Badge></p>
                    <p className="text-xs text-muted">{g.freelancer.full_name} · {formatDate(g.created_at)}</p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={async () => { if (window.confirm(`Hide "${g.title}"?`)) { await freelanceApi.hideGig(g.id, true); load(); } }}>Hide</Button>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
