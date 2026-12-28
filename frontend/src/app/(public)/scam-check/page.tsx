import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { ScamChecker } from "@/components/sections/fixlist2/ScamChecker";

export const metadata: Metadata = {
  title: "Job scam checker",
  description: "Paste a job message from WhatsApp, Facebook or email and see whether it looks like a scam.",
};

export default function ScamCheckPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro
        eyebrow="Stay safe"
        title="Job scam checker"
        text="Got a job offer on WhatsApp, Facebook or by email? Paste it here. We check it for the usual signs of a scam and tell you what to do."
      />
      <ScamChecker />
    </section>
  );
}
