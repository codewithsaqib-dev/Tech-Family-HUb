import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { CompaniesDirectory } from "@/components/sections/jobs3/CompaniesDirectory";

export const metadata: Metadata = {
  title: "Verified companies",
  description: "Software houses and companies verified by Tech Family Hub: open jobs, internships and company details.",
};

export default function CompaniesPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Companies" title="Verified companies" text="Every company here sent its registration and documents, and our team called them before verifying." />
      <CompaniesDirectory />
    </section>
  );
}
