import { Suspense } from "react";
import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { FreelanceHub } from "@/components/sections/freelance/FreelanceHub";

export const metadata: Metadata = { title: "Freelance", description: "Small paid projects from clients and fixed-price services from Pakistan's tech members." };

export default function FreelancePage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Freelance" title="Hire members or find paid work" text="Clients post small projects. Members send proposals or offer fixed-price services." />
      <Suspense>
        <FreelanceHub />
      </Suspense>
    </section>
  );
}
