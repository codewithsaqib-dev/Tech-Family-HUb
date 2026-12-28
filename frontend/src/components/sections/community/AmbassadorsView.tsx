"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award } from "lucide-react";
import { communityApi } from "@/lib/endpoints/community";
import type { AmbassadorItem } from "@/types/phase3";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { Avatar } from "@/components/sections/career/Avatar";

/** #44 public list of campus ambassadors, one per university. */
export function AmbassadorsView() {
  const [items, setItems] = useState<AmbassadorItem[] | null>(null);
  useEffect(() => {
    communityApi.ambassadors().then(setItems).catch(() => setItems([]));
  }, []);
  return (
    <>
      <div className="mb-6"><Link href="/dashboard/ambassador" className="btn btn-primary btn-sm">Become an ambassador</Link></div>
      {!items ? <Spinner /> : items.length === 0 ? <EmptyState icon={Award} title="No ambassadors yet" text="Be the first from your university." /> : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((a) => (
            <li key={a.person.id}>
              <Card className="flex items-center gap-3">
                <Avatar id={a.person.avatar_id} name={a.person.full_name} />
                <div>
                  <p className="font-medium text-white">{a.person.username ? <Link href={`/u/${a.person.username}`} className="hover:underline">{a.person.full_name}</Link> : a.person.full_name}</p>
                  <p className="text-sm text-muted">{a.university}</p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
