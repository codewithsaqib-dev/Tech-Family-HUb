import type { Metadata } from "next";
import { PageHero } from "@/components/sections/shared/PageHero";
import { OpportunityList } from "@/components/sections/opportunities/OpportunityList";
import { SafetyNote } from "@/components/sections/opportunities/SafetyNote";

export const metadata: Metadata = {
  title: "Verified Opportunities",
  description:
    "Jobs, internships and projects checked by our team before they go live. No fake jobs, no fees.",
};

export default function OpportunitiesPage() {
  return (
    <>
      <PageHero
        eyebrow="Checked by our team"
        title="Verified Opportunities"
        text="Jobs, internships and projects checked by our team before they go live. No fake jobs, no fees."
        labels={[
          { icon: "briefcase", text: "New jobs weekly", position: "top-right" },
          {
            icon: "check",
            tone: "orange",
            text: "Verified",
            position: "mid-left",
            phase: 1,
          },
        ]}
      />
      <OpportunityList />
      <SafetyNote />
    </>
  );
}
