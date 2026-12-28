import { salaryText, workModeText } from "@/lib/jobs";
import Link from "next/link";
import { Bookmark, BookmarkCheck, Briefcase } from "lucide-react";
import { FIELD_LABEL, JOB_LEVEL_LABEL, OPPORTUNITY_TYPE_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import { Tag } from "@/components/ui/Tag";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { ReportButton } from "@/components/sections/opportunities/ReportButton";
import type { Opportunity } from "@/types";

interface OpportunityCardProps {
  opportunity: Opportunity;
  onApply?: (o: Opportunity) => void;
  onToggleSave?: (o: Opportunity) => void;
}

export function OpportunityCard({
  opportunity: o,
  onApply,
  onToggleSave,
}: OpportunityCardProps) {
  const titleId = `opp-${o.id}-title`;

  return (
    <Card
      as="article"
      lift
      aria-labelledby={titleId}
      className="flex h-full flex-col p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <VerifiedBadge />
        <span className="flex flex-wrap justify-end gap-1">
          {o.level && <Badge tone="success">{JOB_LEVEL_LABEL[o.level]}</Badge>}
          <Badge tone="blue">{OPPORTUNITY_TYPE_LABEL[o.type]}</Badge>
        </span>
      </div>

      <div className="mt-4 flex items-start gap-3">
        <IconTile icon={Briefcase} />
        <div className="min-w-0">
          <h3
            id={titleId}
            className="font-heading text-base font-semibold leading-snug text-white"
          >
            <Link
              href={`/opportunities/${o.id}`}
              className="hover:text-electric"
            >
              {o.title}
            </Link>
          </h3>
          <p className="mt-1 truncate text-[13px] uppercase tracking-wide text-ink/80">
            {o.company_name}
          </p>
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Details">
        <li>
          <Tag>{o.location}</Tag>
        </li>
        <li>
          <Tag>{FIELD_LABEL[o.field]}</Tag>
        </li>
        <li>
          <Tag>{workModeText(o)}</Tag>
        </li>
        {salaryText(o) && (
          <li>
            <Tag>{salaryText(o)}</Tag>
          </li>
        )}
        {o.deadline && (
          <li>
            <Tag>Deadline: {formatDate(o.deadline)}</Tag>
          </li>
        )}
      </ul>

      <div className="mt-auto flex gap-2 pt-5">
        <Link
          href={`/opportunities/${o.id}`}
          onClick={() => onApply?.(o)}
          className="btn btn-primary flex-1"
          aria-label={`View and apply for ${o.title}`}
        >
          {o.has_applied ? "Applied · View" : "View & apply"}
        </Link>
        {onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(o)}
            aria-pressed={o.is_saved}
            aria-label={
              o.is_saved ? `Remove ${o.title} from saved` : `Save ${o.title}`
            }
            className={cn(
              "btn btn-outline w-11 px-0",
              o.is_saved && "border-electric/60 text-electric",
            )}
          >
            {o.is_saved ? (
              <BookmarkCheck aria-hidden="true" className="h-[18px] w-[18px]" />
            ) : (
              <Bookmark aria-hidden="true" className="h-[18px] w-[18px]" />
            )}
          </button>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <Link href={`/opportunities/${o.id}`} className="text-link text-xs">
          Details & share
        </Link>
        <ReportButton opportunityId={o.id} title={o.title} />
      </div>
    </Card>
  );
}
