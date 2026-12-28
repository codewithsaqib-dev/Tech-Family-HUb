"use client";

import { useEffect, useState } from "react";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { formatDate } from "@/lib/format";
import type { FreelanceProfile } from "@/types/phase3";
import { Card } from "@/components/ui/Card";
import { AVAILABILITY } from "@/components/sections/freelance/format";
import { GigCard } from "@/components/sections/freelance/GigCard";
import { ReviewsList } from "@/components/sections/freelance/ReviewsList";
import { Stars } from "@/components/sections/freelance/Stars";

/** #24 #98 #99 freelance part of a public profile (hidden when there is nothing to show). */
export function FreelanceBlock({ userId }: { userId: string }) {
  const [f, setF] = useState<FreelanceProfile | null>(null);
  useEffect(() => { freelanceApi.profile(userId).then(setF).catch(() => undefined); }, [userId]);
  if (!f || (!f.gigs.length && !f.reviews && !f.availability)) return null;
  const a = f.availability;
  return (
    <section aria-labelledby="fl-h" className="space-y-4">
      <h2 id="fl-h" className="font-heading text-lg font-semibold text-white">Freelance work</h2>
      <Card className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Stars rating={f.rating} count={f.reviews} />
        <span className="text-sm text-ink">{f.projects_done} project{f.projects_done === 1 ? "" : "s"} completed</span>
        {a && (
          <span className="inline-flex items-center gap-1.5 text-sm text-ink">
            <span className={`h-2.5 w-2.5 rounded-full ${AVAILABILITY[a.status].dot}`} />{AVAILABILITY[a.status].label}
            {a.hours_per_week ? ` · ~${a.hours_per_week} h/week` : ""}
          </span>
        )}
        {a?.note && <p className="w-full text-sm text-muted">{a.note}</p>}
        {a && a.busy.length > 0 && (
          <p className="w-full text-xs text-muted">Not available: {a.busy.map((b) => `${formatDate(b.start)} – ${formatDate(b.end)}${b.note ? ` (${b.note})` : ""}`).join(", ")}</p>
        )}
      </Card>
      {f.gigs.length > 0 && <ul className="grid gap-4 md:grid-cols-2">{f.gigs.map((g) => <li key={g.id}><GigCard g={g} /></li>)}</ul>}
      {f.recent_reviews.length > 0 && <ReviewsList items={f.recent_reviews} />}
    </section>
  );
}
