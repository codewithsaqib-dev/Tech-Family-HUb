import Link from "next/link";
import { CalendarClock, MapPin, Users } from "lucide-react";
import { FIELD_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type { FieldKey } from "@/types";
import type { ClientProjectItem } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { PROJECT_STATUS, budgetText } from "@/components/sections/freelance/format";

export function ProjectCard({ p, showStatus }: { p: ClientProjectItem; showStatus?: boolean }) {
  const st = PROJECT_STATUS[p.status];
  return (
    <Card as="article" lift className="flex h-full flex-col">
      <div className="flex flex-wrap gap-1.5">
        {showStatus && <Badge tone={st.tone}>{st.label}</Badge>}
        {p.field && <Badge>{FIELD_LABEL[p.field as FieldKey] ?? p.field}</Badge>}
        {p.remote ? <Badge tone="success">Remote</Badge> : p.city && <Badge><MapPin aria-hidden="true" className="mr-1 inline h-3 w-3" />{p.city}</Badge>}
      </div>
      <h2 className="mt-2 font-heading text-base font-semibold text-white"><Link href={`/freelance/projects/${p.id}`} className="hover:underline">{p.title}</Link></h2>
      <p className="mt-1 text-sm font-medium text-electric">{budgetText(p.budget_min, p.budget_max)}</p>
      <p className="mt-2 line-clamp-3 text-sm text-ink">{p.description}</p>
      {p.skills.length > 0 && <p className="mt-2 text-xs text-muted">{p.skills.join(" · ")}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1"><Users aria-hidden="true" className="h-3.5 w-3.5" />{p.proposals} proposal{p.proposals === 1 ? "" : "s"}</span>
        {p.deadline && <span className="inline-flex items-center gap-1"><CalendarClock aria-hidden="true" className="h-3.5 w-3.5" />by {formatDate(p.deadline)}</span>}
        <span>{p.client.full_name} · {formatDate(p.created_at)}</span>
      </div>
    </Card>
  );
}
