"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { canAdmin } from "@/lib/auth";
import { OPPORTUNITY_STATUS_LABEL } from "@/lib/constants";
import { adminExtraApi } from "@/lib/endpoints/fixlist2";
import { downloadText } from "@/lib/format";
import { useAuth } from "@/hooks/useAuth";
import type { OpportunityStatus } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Accordion } from "@/components/ui/Accordion";
import { Button } from "@/components/ui/Button";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PendingOpportunities } from "@/components/sections/admin/PendingOpportunities";

const STATUSES: OpportunityStatus[] = ["pending", "approved", "rejected", "expired", "closed"];

/** Fix List 2 #19: one open-and-close section per status; #2: export only for "Export (CSV)". */
export default function AdminOpportunitiesPage() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const exportCsv = async () => {
    setBusy(true);
    setError(null);
    try {
      downloadText(`techfamilyhub-opportunities-${new Date().toISOString().slice(0, 10)}.csv`, await adminExtraApi.exportOpportunities());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <DashboardHeader
        title="Opportunities"
        text="Check the company and details, then approve or reject with a reason."
        action={
          user && canAdmin(user, "opportunities.export") ? (
            <Button variant="outline" size="sm" loading={busy} onClick={() => void exportCsv()}>
              <Download aria-hidden="true" className="h-4 w-4" /> Export CSV
            </Button>
          ) : undefined
        }
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <Accordion
        storageKey="admin-opportunities"
        defaultOpen={["pending"]}
        items={STATUSES.map((s) => ({
          key: s,
          title: OPPORTUNITY_STATUS_LABEL[s],
          content: () => <PendingOpportunities fixedStatus={s} />,
        }))}
      />
    </>
  );
}
