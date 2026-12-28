"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GraduationCap, Trophy } from "lucide-react";
import { featuresApi } from "@/lib/endpoints/fixlist2";
import type { UniversityRow } from "@/types/fixlist2";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";

/** Fix List 2 #25: which universities have the most active members. Only public activity is counted, and a
 *  university is listed once it has a few members, so nobody is singled out. */
export function UniversityBoard() {
  const [data, setData] = useState<{ min_members: number; rows: UniversityRow[] } | null>(null);
  useEffect(() => {
    featuresApi.universities().then(setData).catch(() => setData({ min_members: 3, rows: [] }));
  }, []);
  if (!data) return <Spinner />;
  if (!data.rows.length)
    return <EmptyState icon={GraduationCap} title="Not enough members yet" text={`A university is listed once it has ${data.min_members} or more members. Invite your classmates!`} />;
  return (
    <>
      <Card padded={false} className="overflow-x-auto">
        <table className="data-table">
          <caption className="sr-only">Universities by activity of their members</caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">University</th>
              <th scope="col" className="text-right">Members</th>
              <th scope="col" className="text-right">Profiles completed</th>
              <th scope="col" className="text-right">Tests passed</th>
              <th scope="col" className="text-right">Projects shown</th>
              <th scope="col" className="text-right">Events attended</th>
              <th scope="col" className="text-right">Score</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.university}>
                <td className="tabular-nums">{r.rank <= 3 ? <Trophy aria-label={`Rank ${r.rank}`} className={r.rank === 1 ? "h-4 w-4 text-sunset" : "h-4 w-4 text-muted"} /> : r.rank}</td>
                <td className="font-medium text-white">
                  <Link href={`/people?institution=${encodeURIComponent(r.university)}`} className="hover:underline">{r.university}</Link>
                </td>
                <td className="text-right tabular-nums">{r.members}</td>
                <td className="text-right tabular-nums">{r.profiles_completed}</td>
                <td className="text-right tabular-nums">{r.tests_passed}</td>
                <td className="text-right tabular-nums">{r.projects}</td>
                <td className="text-right tabular-nums">{r.events_attended}</td>
                <td className="text-right font-semibold tabular-nums text-white">{r.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="mt-3 text-xs text-muted">
        Score: 5 per member and completed profile, 4 per test passed, 3 per public project and event attended. Listed from {data.min_members} members.
        Campus ambassadors: <Link href="/community/ambassadors" className="text-link">see who represents each university</Link>.
      </p>
    </>
  );
}
