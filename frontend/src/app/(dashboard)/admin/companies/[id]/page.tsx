import type { Metadata } from "next";
import { AdminCompanyReview } from "@/components/sections/company3/AdminCompanyReview";

export const metadata: Metadata = { title: "Company review" };

export default function AdminCompanyPage({ params }: { params: { id: string } }) {
  return <AdminCompanyReview id={params.id} />;
}
