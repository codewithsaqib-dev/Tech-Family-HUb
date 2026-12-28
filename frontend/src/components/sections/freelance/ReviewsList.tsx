import { formatDate } from "@/lib/format";
import type { FreelanceReviewItem } from "@/types/phase3";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/sections/career/Avatar";
import { Stars } from "@/components/sections/freelance/Stars";

export function ReviewsList({ items }: { items: FreelanceReviewItem[] }) {
  if (!items.length) return <p className="text-sm text-muted">No reviews yet.</p>;
  return (
    <ul className="space-y-3">
      {items.map((r) => (
        <li key={r.id}>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm text-white"><Avatar id={r.author.avatar_id} name={r.author.full_name} size="sm" />{r.author.full_name}</span>
              <Stars rating={r.rating} />
            </div>
            {r.text && <p className="mt-2 text-sm text-ink">{r.text}</p>}
            <p className="mt-2 text-xs text-muted">{r.about} · {formatDate(r.created_at)}</p>
          </Card>
        </li>
      ))}
    </ul>
  );
}
