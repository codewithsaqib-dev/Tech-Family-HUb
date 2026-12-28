import { Suspense } from "react";
import { ReportsTabs } from "@/components/sections/admin/ReportsTabs";

export default function AdminReportsPage() {
  return (
    <Suspense>
      <ReportsTabs />
    </Suspense>
  );
}
