import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { JobsMap } from "@/components/sections/jobs3/JobsMap";

export const metadata: Metadata = { title: "Jobs map", description: "Verified on-site jobs and internships by city in Pakistan." };

export default function JobsMapPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Jobs map" title="Jobs by city" text="Verified on-site and hybrid opportunities across Pakistan." />
      <JobsMap />
    </section>
  );
}
