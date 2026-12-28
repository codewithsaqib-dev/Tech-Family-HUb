import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { InterviewsHub } from "@/components/sections/fixlist2/Interviews";

export const metadata: Metadata = {
  title: "Interview experiences",
  description: "Real interview experiences at Pakistani tech companies: rounds, questions and results, shared by members.",
};

export default function InterviewsPage({ searchParams }: { searchParams?: { company?: string } }) {
  const company = /^[0-9a-f-]{36}$/i.test(searchParams?.company ?? "") ? searchParams!.company : undefined;
  return (
    <section className="container py-10 md:py-14">
      <PageIntro
        eyebrow="Prepare"
        title="Interview experiences"
        text="Which company, which role, how many rounds, what was asked and whether they got an offer, shared by members (names can be hidden)."
      />
      <InterviewsHub companyId={company} />
    </section>
  );
}
