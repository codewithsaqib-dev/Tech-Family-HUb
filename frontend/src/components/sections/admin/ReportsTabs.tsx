"use client";

import { useSearchParams } from "next/navigation";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Accordion } from "@/components/ui/Accordion";
import { ReportsList } from "@/components/sections/admin/ReportsList";
import { MessageReportsList } from "@/components/sections/admin/MessageReportsList";

/** Fix List 2 #19: job reports and message reports as open-and-close sections. */
export function ReportsTabs() {
  const linked = useSearchParams().get("tab") === "messages" ? "messages" : null;
  return (
    <>
      <DashboardHeader title="Reports" text="Posts and conversations members reported. Three open reports hide a post until you check it." />
      <Accordion
        storageKey="admin-reports"
        openKey={linked}
        defaultOpen={["jobs"]}
        items={[
          { key: "jobs", title: "Job reports", summary: "Posts reported as fake, scam or wrong", content: () => <ReportsList /> },
          { key: "messages", title: "Message reports", summary: "Harassment, scams, spam in messages", content: () => <MessageReportsList /> },
        ]}
      />
    </>
  );
}
