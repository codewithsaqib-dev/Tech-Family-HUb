import type { Metadata } from "next";
import { RecruitersManager } from "@/components/sections/company3/RecruitersManager";

export const metadata: Metadata = { title: "Company team" };

export default function CompanyTeamPage() {
  return <RecruitersManager />;
}
