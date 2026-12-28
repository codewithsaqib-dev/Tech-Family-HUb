import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { MentorsView } from "@/components/sections/community/MentorsView";

export const metadata: Metadata = { title: "Mentors" };

export default function MentorsPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Mentorship" title="Learn from seniors" text="Experienced members, approved by our team, give their time to help students." />
      <MentorsView />
    </section>
  );
}
