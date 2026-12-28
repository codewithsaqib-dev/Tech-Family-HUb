import { OPPORTUNITY_STATUS_LABEL, STATUS_LABEL } from "@/lib/constants";
import { Badge } from "@/components/ui/Badge";
import type { AccountStatus, OpportunityStatus } from "@/types";

type Status = OpportunityStatus | AccountStatus;

const TONE: Record<Status, "verified" | "blue" | "success" | "danger"> = {
  pending: "verified",
  pending_verification: "verified",
  approved: "success",
  active: "success",
  rejected: "danger",
  suspended: "danger",
  expired: "blue",
  closed: "blue",
};

export function StatusBadge({ status }: { status: Status }) {
  const label =
    status in OPPORTUNITY_STATUS_LABEL
      ? OPPORTUNITY_STATUS_LABEL[status as OpportunityStatus]
      : STATUS_LABEL[status as AccountStatus];
  return <Badge tone={TONE[status]}>{label}</Badge>;
}
