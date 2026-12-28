"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardCheck, Clock } from "lucide-react";
import { testsApi } from "@/lib/endpoints/tests";
import { useDebounce } from "@/hooks/useDebounce";
import type { TestFull } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";

export const LEVELS = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

/** #43 approved skill tests. Passing gives a "<Skill> Verified" badge. */
export function TestsBrowser() {
  const [items, setItems] = useState<TestFull[] | null>(null);
  const [skill, setSkill] = useState("");
  const [level, setLevel] = useState("");
  const ds = useDebounce(skill, 300);
  useEffect(() => {
    testsApi.list(ds || undefined, level || undefined).then(setItems).catch(() => setItems([]));
  }, [ds, level]);
  return (
    <>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Input id="t-skill" aria-label="Skill" placeholder="Skill, e.g. Python" value={skill} onChange={(e) => setSkill(e.target.value)} />
        <Select id="t-level" aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)} options={LEVELS} placeholder="All levels" />
      </div>
      {!items ? <Spinner /> : items.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="No tests yet" text="Tests appear here after our team approves them." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <li key={t.id}>
              <Card lift className="flex h-full flex-col">
                <div className="flex flex-wrap gap-1.5"><Badge tone="blue">{t.skill}</Badge><Badge>{t.level}</Badge></div>
                <h2 className="mt-3 font-heading font-semibold text-white"><Link href={`/tests/${t.id}`} className="hover:underline">{t.title}</Link></h2>
                <p className="mt-1 text-xs text-muted">Created by {t.creator_label}</p>
                <p className="mt-auto inline-flex items-center gap-1 pt-4 text-xs text-muted">
                  <Clock aria-hidden="true" className="h-3.5 w-3.5" /> {t.question_count} questions · {t.time_limit_min} min · pass {t.pass_mark}%
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
