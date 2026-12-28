import type { Metadata } from "next";
import { ApplicantsView } from "@/components/sections/company3/ApplicantsView";

export const metadata: Metadata = { title: "Applicants" };

export default function ApplicantsPage({ params }: { params: { id: string } }) {
  return <ApplicantsView opportunityId={params.id} />;
}
