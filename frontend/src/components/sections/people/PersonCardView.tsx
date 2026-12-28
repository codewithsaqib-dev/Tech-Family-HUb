import Link from "next/link";
import { MapPin } from "lucide-react";
import { FIELD_LABEL } from "@/lib/constants";
import { WORK_STATUS_LABEL } from "@/lib/career";
import type { PersonCard } from "@/types/career";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/sections/career/Avatar";

export function PersonCardView({ p }: { p: PersonCard }) {
  return (
    <Card as="article" lift className="flex h-full flex-col">
      <div className="flex items-start gap-3">
        <Avatar id={p.avatar_id} name={p.full_name} />
        <div className="min-w-0">
          <h2 className="font-heading text-base font-semibold text-white">
            <Link href={`/u/${p.username}`} className="hover:underline">
              {p.full_name}
            </Link>
          </h2>
          {p.headline && <p className="line-clamp-2 text-sm text-ink">{p.headline}</p>}
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5" /> {p.city}
            {p.institution ? ` · ${p.institution}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {p.verified && <Badge tone="verified">Verified</Badge>}
        {p.work_status !== "not_looking" && <Badge tone="success">{WORK_STATUS_LABEL[p.work_status]}</Badge>}
        <Badge>{p.role}</Badge>
      </div>
      {p.skills.length > 0 && <p className="mt-3 text-xs text-muted">{p.skills.join(" · ")}</p>}
      {p.fields.length > 0 && (
        <p className="mt-auto pt-3 text-xs text-muted">{p.fields.map((f) => FIELD_LABEL[f]).join(", ")}</p>
      )}
    </Card>
  );
}
