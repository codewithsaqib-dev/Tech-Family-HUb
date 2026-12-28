import { Suspense } from "react";
import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { LearnHub } from "@/components/sections/learn/LearnHub";

export const metadata: Metadata = { title: "Learn", description: "Roadmaps, free resources, project ideas, open-source issues, blog and tech news for Pakistan's tech students." };

export default function LearnPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Learn" title="Learn step by step" text="Roadmaps, free resources, project ideas and more, picked by the team." />
      <Suspense>
        <LearnHub />
      </Suspense>
    </section>
  );
}
