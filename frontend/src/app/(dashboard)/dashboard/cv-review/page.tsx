import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CvReview } from "@/components/sections/fixlist2/CvReview";

export const metadata: Metadata = { title: "CV review" };

export default function CvReviewPage() {
  return (
    <>
      <DashboardHeader
        title="CV review"
        text="Get suggestions: missing sections, numbers in achievements, summary, spelling, length, skills for your field and links."
      />
      <CvReview />
    </>
  );
}
