import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { FadeUp } from "@/components/motion/FadeUp";
import { PageHero } from "@/components/sections/shared/PageHero";
import { CtaStrip } from "@/components/sections/shared/CtaStrip";
import { WhyPost } from "@/components/sections/companies/WhyPost";
import { HowItWorks } from "@/components/sections/companies/HowItWorks";
import { OpportunityForm } from "@/components/sections/companies/OpportunityForm";

export const metadata: Metadata = {
  title: "For Companies",
  description:
    "Post jobs, internships and projects for free and reach students, developers, designers, AI and IT professionals across Pakistan.",
};

export default function ForCompaniesPage() {
  return (
    <>
      <PageHero
        eyebrow="For software houses & companies"
        title="Hire Pakistan's Tech Talent"
        text="Post jobs, internships and projects for free and reach students, developers, designers, AI and IT professionals across Pakistan."
        actions={
          <>
            <ButtonLink href="#submit">Post an Opportunity</ButtonLink>
            <ButtonLink href="/contact" variant="outline">
              Partner with us
            </ButtonLink>
          </>
        }
        labels={[
          {
            icon: "tag",
            tone: "orange",
            text: "100% free",
            position: "top-right",
          },
          {
            icon: "shield",
            text: "Verified talent",
            position: "bottom-left",
            phase: 1,
          },
        ]}
      />
      <WhyPost />
      <HowItWorks />

      <section
        id="submit"
        aria-labelledby="submit-title"
        className="container section scroll-mt-20"
      >
        <FadeUp>
          <div className="glass-card p-5 sm:p-8">
            <h2 id="submit-title" className="section-title">
              Submit an opportunity
            </h2>
            <p className="mb-6 mt-1.5 text-sm text-muted">
              Fields marked * are required.
            </p>
            <OpportunityForm />
          </div>
        </FadeUp>
      </section>

      <div className="container pb-16 pt-6">
        <CtaStrip
          title="Partner with us"
          text="Software houses and universities: sessions, hackathons and hiring drives."
          action={
            <ButtonLink href="/contact" variant="join">
              Contact Us
            </ButtonLink>
          }
        />
      </div>
    </>
  );
}
