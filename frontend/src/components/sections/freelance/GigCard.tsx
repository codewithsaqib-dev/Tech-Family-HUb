import Link from "next/link";
import { Clock } from "lucide-react";
import { fileUrl } from "@/lib/api";
import type { GigItem } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/sections/career/Avatar";
import { AVAILABILITY, money } from "@/components/sections/freelance/format";
import { Stars } from "@/components/sections/freelance/Stars";

export function GigCard({ g, showStatus }: { g: GigItem; showStatus?: boolean }) {
  const first = g.image_ids[0];
  return (
    <Card as="article" lift className="flex h-full flex-col">
      {first && (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded sample work
        <img src={fileUrl(first)} alt="" loading="lazy" className="-mx-1 -mt-1 mb-3 aspect-video w-[calc(100%+0.5rem)] rounded-tile object-cover" />
      )}
      {showStatus && g.status !== "active" && <div className="mb-2"><Badge tone={g.status === "hidden" ? "danger" : "blue"}>{g.status === "hidden" ? "Hidden by the team" : "Paused"}</Badge></div>}
      <h2 className="font-heading text-base font-semibold text-white"><Link href={`/freelance/gigs/${g.id}`} className="hover:underline">{g.title}</Link></h2>
      <p className="mt-1 line-clamp-2 text-sm text-ink">{g.description}</p>
      <div className="mt-3 flex items-center gap-2 text-xs text-muted">
        <Avatar id={g.freelancer.avatar_id} name={g.freelancer.full_name} size="sm" />
        <span>{g.freelancer.full_name}</span>
        {g.availability && <span className={`h-2 w-2 rounded-full ${AVAILABILITY[g.availability].dot}`} title={AVAILABILITY[g.availability].label} />}
      </div>
      <div className="mt-auto flex items-end justify-between gap-2 pt-4">
        <div>
          <Stars rating={g.rating} count={g.reviews} />
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted"><Clock aria-hidden="true" className="h-3.5 w-3.5" />{g.delivery_days} day{g.delivery_days === 1 ? "" : "s"}</p>
        </div>
        <p className="text-right"><span className="block text-xs text-muted">From</span><span className="font-heading text-lg font-semibold text-white">{money(g.price)}</span></p>
      </div>
    </Card>
  );
}
