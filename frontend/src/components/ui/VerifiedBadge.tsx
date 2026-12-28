import { Check } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

export function VerifiedBadge() {
  return (
    <Badge tone="verified">
      <Check aria-hidden="true" className="h-3 w-3" strokeWidth={2.5} />
      Verified
    </Badge>
  );
}
