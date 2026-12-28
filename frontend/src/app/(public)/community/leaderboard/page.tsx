import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { LeaderboardView } from "@/components/sections/community/LeaderboardView";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Leaderboard" title="Most helpful members" text="Points for helping others, sharing projects, attending events and mentoring." />
      <LeaderboardView />
    </section>
  );
}
