"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { communityApi } from "@/lib/endpoints/community";
import { useAuth } from "@/hooks/useAuth";
import type { PollItem } from "@/types/phase3";
import { Card } from "@/components/ui/Card";

/** #89 quick polls from the team. Results show after you vote. */
export function PollWidget() {
  const { user } = useAuth();
  const router = useRouter();
  const [polls, setPolls] = useState<PollItem[]>([]);
  useEffect(() => {
    communityApi.polls(true).then(setPolls).catch(() => undefined);
  }, [user?.id]);
  if (!polls.length) return null;
  return (
    <div className="space-y-4">
      {polls.slice(0, 2).map((p) => (
        <Card key={p.id}>
          <p className="mb-3 font-medium text-white">{p.question}</p>
          <ul className="space-y-2">
            {p.options.map((o, i) => {
              const pct = p.total ? Math.round((p.counts[i] ?? 0) * 100 / p.total) : 0;
              return (
                <li key={o}>
                  {p.my_vote === null ? (
                    <button type="button" className="w-full rounded-tile border border-line px-3 py-2 text-left text-sm text-ink hover:border-electric hover:text-white"
                      onClick={async () => {
                        if (!user) return router.push("/login?next=/community");
                        const next = await communityApi.votePoll(p.id, i);
                        setPolls(polls.map((x) => (x.id === p.id ? next : x)));
                      }}>{o}</button>
                  ) : (
                    <div className="text-sm">
                      <div className="flex justify-between"><span className={p.my_vote === i ? "text-white" : "text-ink"}>{o}{p.my_vote === i ? " ✓" : ""}</span><span className="text-muted">{pct}%</span></div>
                      <progress className="progress mt-1 h-1.5" value={pct} max={100} aria-label={`${o}: ${pct}%`} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-muted">{p.total} votes</p>
        </Card>
      ))}
    </div>
  );
}
