"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { featuresApi } from "@/lib/endpoints/fixlist2";
import type { InterviewStory } from "@/types/fixlist2";
import { Card } from "@/components/ui/Card";
import { RESULT_LABEL } from "@/components/sections/fixlist2/Interviews";

/** Fix List 2 #23: interview experiences on the company's page, next to the reviews (#132). */
export function CompanyInterviews({ companyId }: { companyId: string }) {
  const [items, setItems] = useState<InterviewStory[] | null>(null);
  useEffect(() => {
    featuresApi.interviews({ company: companyId }).then(setItems).catch(() => setItems([]));
  }, [companyId]);
  return (
    <Card>
      <h2 className="font-heading text-sm font-semibold text-white">Interview experiences</h2>
      {items && items.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {items.slice(0, 3).map((s) => (
            <li key={s.id} className="text-sm">
              <p className="text-white">{s.role}</p>
              <p className="text-xs text-muted">{s.rounds} round{s.rounds === 1 ? "" : "s"} · {RESULT_LABEL[s.result]}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-muted">No interview experiences yet.</p>
      )}
      <Link href={`/interviews?company=${companyId}`} className="mt-3 inline-block text-sm text-electric hover:underline">
        {items && items.length ? "Read all" : "Share yours"}
      </Link>
    </Card>
  );
}
