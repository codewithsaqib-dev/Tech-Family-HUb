"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Star, Users } from "lucide-react";
import { companyApi } from "@/lib/endpoints/jobs";
import type { ShortlistItem } from "@/types/phase3";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Avatar } from "@/components/sections/career/Avatar";
import { MessageButton } from "@/components/sections/people/MessageButton";

/** #102 candidates the company saved from Find Talent or applicants. */
export function ShortlistView() {
  const [items, setItems] = useState<ShortlistItem[] | null>(null);
  useEffect(() => {
    companyApi.shortlist().then(setItems).catch(() => setItems([]));
  }, []);
  return (
    <>
      <DashboardHeader title="Talent list" text="Candidates you saved. Add more from Find Talent." action={<Link href="/people" className="btn btn-outline btn-sm">Find Talent</Link>} />
      {!items ? <Spinner /> : items.length === 0 ? (
        <EmptyState icon={Users} title="No saved candidates" text="Use the star on a profile or applicant to save them here." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {items.map((s) => (
            <li key={s.person.id}>
              <Card className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Avatar id={s.person.avatar_id} name={s.person.full_name} />
                  <div>
                    <p className="font-medium text-white">{s.person.username ? <Link href={`/u/${s.person.username}`} className="hover:underline">{s.person.full_name}</Link> : s.person.full_name}</p>
                    {s.headline && <p className="text-sm text-ink">{s.headline}</p>}
                    <p className="text-xs text-muted">{[s.city, s.skills.join(", ")].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <MessageButton userId={s.person.id} name={s.person.full_name} label="Message" />
                  <Button size="sm" variant="ghost" onClick={async () => setItems(await companyApi.setShortlist(s.person.id, false))}>
                    <Star aria-hidden="true" className="h-4 w-4" /> Remove
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
