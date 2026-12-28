"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { peopleApi } from "@/lib/endpoints/career";
import type { UniversityCount } from "@/types/career";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { PageIntro } from "@/components/sections/shared/PageIntro";

/** #61 alumni network by university. */
export default function AlumniPage() {
  const [items, setItems] = useState<UniversityCount[] | null>(null);
  useEffect(() => {
    peopleApi.universities().then(setItems).catch(() => setItems([]));
  }, []);
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Alumni network" title="Universities in the community" text="Find current students and graduates of your university for advice, mentoring and referrals." />
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState icon={GraduationCap} title="No universities yet" text="Members appear here once they add their university and turn on the directory." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((u) => (
            <li key={u.name}>
              <Card lift>
                <Link href={`/people?institution=${encodeURIComponent(u.name)}`} className="block">
                  <p className="font-heading font-semibold text-white">{u.name}</p>
                  <p className="mt-1 text-sm text-muted">{u.members} {u.members === 1 ? "member" : "members"}</p>
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
