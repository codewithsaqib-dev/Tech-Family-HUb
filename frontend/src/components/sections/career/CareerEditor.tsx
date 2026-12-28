"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FileText } from "lucide-react";
import { careerApi } from "@/lib/endpoints/career";
import { errorMessage } from "@/lib/api";
import type { Career, EntryKind } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { BasicsSection } from "@/components/sections/career/BasicsSection";
import { CAREER_TABS, careerSummary, type CareerTab } from "@/components/sections/career/CareerTabs";
import { Accordion } from "@/components/ui/Accordion";
import { MyInternshipCertificates } from "@/components/sections/fixlist2/CompanyCertificates";
import { CompletenessBar } from "@/components/sections/career/CompletenessBar";
import { EntrySection } from "@/components/sections/career/EntrySection";
import { FreelanceSection } from "@/components/sections/career/FreelanceSection";
import { RecommendationsSection } from "@/components/sections/career/RecommendationsSection";
import { SkillsSection } from "@/components/sections/career/SkillsSection";
import { VisibilitySection } from "@/components/sections/career/VisibilitySection";

const ENTRY_TABS: EntryKind[] = ["education", "certificate", "experience", "honor", "project"];

/** #35 Career Profile editor. Fix List 2 #19: the ten sections are open-and-close sections (accordion), one
 *  under another, all closed at first; ?tab=education still opens that section straight away. */
export function CareerEditor() {
  const params = useSearchParams();
  const raw = params.get("tab");
  const linked: CareerTab | null = CAREER_TABS.some(([k]) => k === raw) ? (raw as CareerTab) : null;
  const [career, setCareer] = useState<Career | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    careerApi.get().then(setCareer).catch((e) => setError(errorMessage(e)));
  }, []);

  return (
    <>
      <DashboardHeader
        title="Career profile"
        text="Your full profile. Your resume is built from it automatically."
        action={
          <ButtonLink href="/dashboard/career/resume" size="sm">
            <FileText aria-hidden="true" className="h-4 w-4" /> Resume builder
          </ButtonLink>
        }
      />
      {error && <Alert tone="error">{error}</Alert>}
      {!career ? (
        !error && <Spinner />
      ) : (
        <>
          <div className="mb-6">
            <CompletenessBar percent={career.completeness.percent} missing={career.completeness.missing} />
          </div>
          <Accordion
            storageKey="career"
            openKey={linked}
            items={[...CAREER_TABS, ["internships", "Internship certificates"] as const].map(([key, label]) => ({
              key,
              title: label,
              summary: key === "internships" ? "Issued by companies, with a verify code" : careerSummary(key as CareerTab, career),
              content: () =>
                key === "basics" ? (
                  <BasicsSection career={career} onChange={setCareer} />
                ) : ENTRY_TABS.includes(key as EntryKind) ? (
                  <EntrySection key={key} kind={key as EntryKind} career={career} onChange={setCareer} />
                ) : key === "skills" ? (
                  <SkillsSection career={career} onChange={setCareer} />
                ) : key === "freelance" ? (
                  <FreelanceSection career={career} onChange={setCareer} />
                ) : key === "visibility" ? (
                  <VisibilitySection career={career} onChange={setCareer} />
                ) : key === "internships" ? (
                  <MyInternshipCertificates />
                ) : (
                  <RecommendationsSection />
                ),
            }))}
          />
        </>
      )}
    </>
  );
}
