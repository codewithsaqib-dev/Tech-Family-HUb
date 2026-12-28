"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { peopleApi } from "@/lib/endpoints/career";
import type { Spotlight as SpotlightItem } from "@/types/career";
import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Avatar } from "@/components/sections/career/Avatar";

/** #60 Member spotlight / member of the month (picked by admins). Hidden when nobody is picked. */
export function Spotlight() {
  const [items, setItems] = useState<SpotlightItem[]>([]);
  useEffect(() => {
    peopleApi.spotlight().then(setItems).catch(() => undefined);
  }, []);
  if (!items.length) return null;
  return (
    <section className="section">
      <div className="container">
        <Eyebrow>Member spotlight</Eyebrow>
        <SectionHeading title="Members of the month" className="mt-3" />
        <ul className="grid gap-4 md:grid-cols-3">
          {items.map(({ person, note }) => (
            <li key={person.username}>
              <Card lift className="h-full">
                <Link href={`/u/${person.username}`} className="flex items-center gap-3">
                  <Avatar id={person.avatar_id} name={person.full_name} />
                  <div>
                    <p className="inline-flex items-center gap-1 font-heading font-semibold text-white">
                      {person.full_name} <Star aria-hidden="true" className="h-4 w-4 text-sunset" />
                    </p>
                    {person.headline && <p className="text-sm text-muted">{person.headline}</p>}
                  </div>
                </Link>
                {note && <p className="mt-3 text-sm text-ink">{note}</p>}
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
