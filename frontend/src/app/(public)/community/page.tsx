import { Suspense } from "react";
import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { CommunityHub } from "@/components/sections/community/CommunityHub";

export const metadata: Metadata = { title: "Community", description: "Q&A, forums, project showcase, team-up board, success stories and company reviews from Pakistan's tech community." };

export default function CommunityPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Community" title="Ask, share and build together" text="Questions, discussions, projects and teammates, all in one place." />
      <Suspense>
        <CommunityHub />
      </Suspense>
    </section>
  );
}
