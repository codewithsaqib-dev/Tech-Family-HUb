import type { Metadata } from "next";
import { CompanyCertificates } from "@/components/sections/fixlist2/CompanyCertificates";

export const metadata: Metadata = { title: "Internship certificates" };

export default function CompanyCertificatesPage() {
  return <CompanyCertificates />;
}
