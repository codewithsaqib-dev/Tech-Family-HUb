"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { communityApi } from "@/lib/endpoints/community";
import { useAuth } from "@/hooks/useAuth";
import type { Leaderboard } from "@/types/phase3";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { Avatar } from "@/components/sections/career/Avatar";

/** #38 monthly leaderboard. Points only come from approved or upvoted contributions. */
export function LeaderboardView() {
  const { user } = useAuth();
  const [month, setMonth] = useState("");
  const [b, setB] = useState<Leaderboard | null>(null);
  useEffect(() => {
    communityApi.leaderboard(month || undefined).then(setB).catch(() => undefined);
  }, [month, user?.id]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-heading text-base font-semibold text-white">Top members {b ? `· ${b.month}` : ""}</h2>
          <label className="flex items-center gap-2 text-sm text-muted">Month <Input id="lb-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-40" /></label>
        </div>
        {!b ? <Spinner /> : b.rows.length === 0 ? <p className="text-sm text-muted">No points yet this month.</p> : (
          <ol className="divide-y divide-line">
            {b.rows.map((r) => (
              <li key={r.person.id} className="flex items-center justify-between gap-3 py-2">
                <span className="flex items-center gap-3">
                  <span className={r.rank <= 3 ? "w-6 font-heading text-lg font-bold text-sunset" : "w-6 text-muted"}>{r.rank}</span>
                  <Avatar id={r.person.avatar_id} name={r.person.full_name} size="sm" />
                  {r.person.username ? <Link href={`/u/${r.person.username}`} className="text-white hover:underline">{r.person.full_name}</Link> : <span className="text-white">{r.person.full_name}</span>}
                </span>
                <span className="tabular-nums text-white">{r.points}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
      <aside className="space-y-4">
        {b && b.my_points !== null && (
          <Card className="text-center">
            <Trophy aria-hidden="true" className="mx-auto h-8 w-8 text-sunset" />
            <p className="mt-2 font-heading text-3xl font-bold text-white">{b.my_points}</p>
            <p className="text-sm text-muted">your points this month · {b.my_total} all time</p>
          </Card>
        )}
        <Card>
          <h2 className="mb-2 font-heading text-sm font-semibold text-white">How to earn points</h2>
          <ul className="space-y-1 text-sm text-ink">
            <li>Answer marked correct: 15</li><li>Upvote on your post or answer: 2</li><li>Project approved in Showcase: 10</li>
            <li>Success story approved: 5</li><li>Attending an event: 5</li><li>Becoming a mentor: 20</li>
            <li>Friend joins with your link and completes their profile: 10</li><li>Ambassador task done: 5</li>
          </ul>
        </Card>
      </aside>
    </div>
  );
}
