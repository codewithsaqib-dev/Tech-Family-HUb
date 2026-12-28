import type { Metadata } from "next";
import { CompanyProfileEditor } from "@/components/sections/company3/CompanyProfileEditor";

export const metadata: Metadata = { title: "Company profile" };

export default function CompanyProfilePage() {
  return <CompanyProfileEditor />;
}
