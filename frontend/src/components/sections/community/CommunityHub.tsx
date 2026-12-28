"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Award, GraduationCap, HeartHandshake, Trophy, Users } from "lucide-react";
import type { PostKind } from "@/types/phase3";
import { Card } from "@/components/ui/Card";
import { BOARD } from "@/components/sections/community/kinds";
import { Board } from "@/components/sections/community/Board";
import { PollWidget } from "@/components/sections/community/PollWidget";
import { Accordion } from "@/components/ui/Accordion";

const TABS: PostKind[] = ["question", "discussion", "showcase", "teamup", "story", "review", "feedback"];

export function CommunityHub() {
  const params = useSearchParams();
  const raw = params.get("tab");
  const linked: PostKind | null = TABS.includes(raw as PostKind) ? (raw as PostKind) : null;
  const company = params.get("company") ?? undefined;
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
      <div>
        {/* Fix List 2 #19: each board is an open-and-close section. */}
        <Accordion
          storageKey="community"
          openKey={linked}
          defaultOpen={["question"]}
          items={TABS.map((k) => ({
            key: k,
            title: BOARD[k].title,
            content: () => <Board key={`${k}-${company ?? ""}`} kind={k} companyId={k === "review" ? company : undefined} />,
          }))}
        />
      </div>
      <aside className="space-y-4">
        <PollWidget />
        <Card className="space-y-3">
          {[
            ["/community/groups", "Groups & chapters", Users],
            ["/community/mentors", "Find a mentor", HeartHandshake],
            ["/community/leaderboard", "Leaderboard", Trophy],
            ["/community/ambassadors", "Campus ambassadors", Award],
            ["/tests", "Skill tests", GraduationCap],
          ].map(([href, label, Icon]) => {
            const I = Icon as typeof Users;
            return (
              <Link key={href as string} href={href as string} className="flex items-center gap-2 text-sm text-ink hover:text-white">
                <I aria-hidden="true" className="h-4 w-4 text-electric" /> {label as string}
              </Link>
            );
          })}
        </Card>
      </aside>
    </div>
  );
}
