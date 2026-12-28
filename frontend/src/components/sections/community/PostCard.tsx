import Link from "next/link";
import { CheckCircle2, MessageSquare, Star, ThumbsUp } from "lucide-react";
import { fileUrl } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { PostItem } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/sections/career/Avatar";

export function PostCard({ p }: { p: PostItem }) {
  return (
    <Card as="article" lift className="flex h-full flex-col">
      {p.image_id && (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded screenshot
        <img src={fileUrl(p.image_id)} alt="" loading="lazy" className="-mx-1 -mt-1 mb-3 aspect-video w-[calc(100%+0.5rem)] rounded-tile object-cover" />
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        {p.status === "pending" && <Badge tone="blue">Waiting for approval</Badge>}
        {p.status === "closed" && <Badge>Closed</Badge>}
        {p.accepted_comment_id && <Badge tone="success"><CheckCircle2 aria-hidden="true" className="mr-1 inline h-3 w-3" />Answered</Badge>}
        {p.extra.rating && <Badge tone="verified">{"★".repeat(p.extra.rating)}</Badge>}
        {p.company_name && <Badge>{p.company_name}</Badge>}
        {p.tags.slice(0, 3).map((t) => <Badge key={t}>#{t}</Badge>)}
      </div>
      <h2 className="mt-2 font-heading text-base font-semibold text-white"><Link href={`/community/post/${p.id}`} className="hover:underline">{p.title}</Link></h2>
      <p className="mt-1 line-clamp-3 text-sm text-ink">{p.body}</p>
      {(p.extra.skills_needed?.length || p.extra.tech_stack?.length) ? (
        <p className="mt-2 text-xs text-muted">{(p.extra.skills_needed ?? p.extra.tech_stack ?? []).join(" · ")}</p>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-muted">
        <span className="inline-flex items-center gap-2"><Avatar id={p.author.avatar_id} name={p.author.full_name} size="sm" /> {p.author.full_name} · {formatDate(p.created_at)}</span>
        <span className="inline-flex items-center gap-3">
          <span className="inline-flex items-center gap-1"><ThumbsUp aria-hidden="true" className="h-3.5 w-3.5" />{p.score}</span>
          <span className="inline-flex items-center gap-1"><MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />{p.comment_count}</span>
          {p.kind === "review" && <Star aria-hidden="true" className="h-3.5 w-3.5" />}
        </span>
      </div>
    </Card>
  );
}
