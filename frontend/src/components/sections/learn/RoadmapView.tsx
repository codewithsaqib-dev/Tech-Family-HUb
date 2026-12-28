"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, ExternalLink } from "lucide-react";
import { contentApi } from "@/lib/endpoints/content";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useAuth } from "@/hooks/useAuth";
import type { RoadmapItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

/** #75 roadmap with a tick per step (saved per member). */
export function RoadmapView({ slug }: { slug: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [r, setR] = useState<RoadmapItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { contentApi.roadmap(slug).then(setR).catch((e) => setError(errorMessage(e))); }, [slug, user?.id]);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!r) return <Spinner />;
  const pct = r.steps.length ? Math.round((r.done.length * 100) / r.steps.length) : 0;
  const toggle = async (i: number) => {
    if (!user) return router.push(`/login?next=/learn/roadmaps/${slug}`);
    const done = r.done.includes(i) ? r.done.filter((x) => x !== i) : [...r.done, i];
    setR({ ...r, done });
    setR(await contentApi.progress(r.id, done));
  };
  return (
    <div className="space-y-6">
      <Card>
        <h1 className="font-heading text-2xl font-bold text-white">{r.title}</h1>
        <p className="mt-2 whitespace-pre-line text-ink">{r.description}</p>
        {user && <><progress className="progress mt-4" value={pct} max={100} aria-label={`${pct}% done`} /><p className="mt-1 text-xs text-muted">{r.done.length} of {r.steps.length} steps done</p></>}
      </Card>
      <ol className="space-y-3">
        {r.steps.map((s, i) => {
          const done = r.done.includes(i);
          return (
            <li key={i}>
              <Card className={cn(done && "border-emerald-500/40")}>
                <button type="button" onClick={() => toggle(i)} aria-pressed={done} className="flex w-full items-start gap-3 text-left">
                  {done ? <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" /> : <Circle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-muted" />}
                  <span>
                    <span className="font-medium text-white">{i + 1}. {s.title}</span>
                    {s.description && <span className="mt-1 block whitespace-pre-line text-sm text-ink">{s.description}</span>}
                  </span>
                </button>
                {s.links && s.links.length > 0 && (
                  <ul className="ml-8 mt-2 flex flex-wrap gap-3">
                    {s.links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer nofollow" className="inline-flex items-center gap-1 text-xs text-electric hover:underline"><ExternalLink aria-hidden="true" className="h-3 w-3" />{l.label}</a></li>)}
                  </ul>
                )}
              </Card>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
