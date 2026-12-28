import type { Metadata } from "next";
import { MonthlyReportView } from "@/components/sections/admin/MonthlyReportView";

export const metadata: Metadata = { title: "Monthly report" };

export default function Page() {
  return <MonthlyReportView />;
}
