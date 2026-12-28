import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { UniversityBoard } from "@/components/sections/fixlist2/UniversityBoard";

export const metadata: Metadata = {
  title: "University leaderboard",
  description: "Which universities have the most active members on Tech Family Hub.",
};

export default function UniversitiesPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Leaderboard" title="University leaderboard" text="Members joined, profiles completed, skill tests passed, projects shown and events attended, by university." />
      <UniversityBoard />
    </section>
  );
}
