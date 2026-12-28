import type { Metadata } from "next";
import { FadeUp } from "@/components/motion/FadeUp";
import { PageHero } from "@/components/sections/shared/PageHero";
import { ContactForm } from "@/components/sections/contact/ContactForm";
import { ContactInfo } from "@/components/sections/contact/ContactInfo";
import { CommunityRules } from "@/components/sections/contact/CommunityRules";

export const metadata: Metadata = {
  title: "Contact & Community Rules",
  description:
    "Questions, partnerships or feedback? Get in touch with Tech Family Hub and read our community rules.",
};

const SUBJECTS: Record<string, string> = {
  partnership: "Partnership with Tech Family Hub",
  support: "Supporting Tech Family Hub",
};

export default function ContactPage({ searchParams }: { searchParams?: { subject?: string } }) {
  // Fix List 2 #14: "Partner with us" opens this page with the subject already set.
  const subject = SUBJECTS[searchParams?.subject ?? ""] ?? "";
  return (
    <>
      <PageHero
        centered
        eyebrow="We reply within 24 hours"
        title="Get in Touch"
        text="Questions, partnerships or feedback? We'd love to hear from you."
      />
      <section
        aria-label="Contact"
        className="container grid gap-5 lg:grid-cols-[1.65fr_1fr]"
      >
        <FadeUp>
          <ContactForm initialSubject={subject} />
        </FadeUp>
        <FadeUp delay={0.1}>
          <ContactInfo />
        </FadeUp>
      </section>
      <CommunityRules />
      <div className="pb-8" />
    </>
  );
}
