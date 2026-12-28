import type { ReactNode } from "react";
import { FIELD_LABEL, OPPORTUNITY_TYPE_LABEL } from "@/lib/constants";
import { applyHref, formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import type { Opportunity } from "@/types";

interface OpportunityRowProps {
  opportunity: Opportunity;
  meta: string;
  action?: ReactNode;
  onApply?: () => void;
}

/** Compact opportunity line for dashboard lists. */
export function OpportunityRow({
  opportunity: o,
  meta,
  action,
  onApply,
}: OpportunityRowProps) {
  return (
    <li className="flex flex-col gap-3 border-b border-line/70 py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-heading text-[15px] font-semibold text-white">
            {o.title}
          </p>
          <Badge tone="blue">{OPPORTUNITY_TYPE_LABEL[o.type]}</Badge>
        </div>
        <p className="mt-1 text-[13px] text-muted">
          {o.company_name} · {o.location} · {FIELD_LABEL[o.field]}
          {o.deadline ? ` · Deadline ${formatDate(o.deadline)}` : ""}
        </p>
        <p className="mt-1 text-xs text-muted">{meta}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <a
          href={applyHref(o.apply_link)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onApply}
          className="btn btn-primary btn-sm"
          aria-label={`Apply for ${o.title}`}
        >
          Apply
        </a>
        {action}
      </div>
    </li>
  );
}
