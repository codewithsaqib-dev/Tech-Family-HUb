import { Star } from "lucide-react";
import { cn } from "@/lib/cn";

/** Read-only rating, e.g. ★ 4.8 (12). */
export function Stars({ rating, count, className }: { rating: number | null; count?: number; className?: string }) {
  if (rating === null) return <span className={cn("text-xs text-muted", className)}>No reviews yet</span>;
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm text-white", className)}>
      <Star aria-hidden="true" className="h-4 w-4 fill-amber-400 text-amber-400" />
      <span className="sr-only">Rated</span>{rating.toFixed(1)}
      {count !== undefined && <span className="text-xs text-muted">({count} review{count === 1 ? "" : "s"})</span>}
    </span>
  );
}

/** 1-5 star picker (radio group, keyboard friendly). */
export function StarInput({ value, onChange, id }: { value: number; onChange: (v: number) => void; id: string }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm text-ink">Rating</legend>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer" htmlFor={`${id}-${n}`}>
            <input id={`${id}-${n}`} type="radio" name={id} value={n} checked={value === n} onChange={() => onChange(n)} className="peer sr-only" />
            <Star aria-hidden="true" className={cn("h-7 w-7 peer-focus-visible:ring-2 peer-focus-visible:ring-electric", n <= value ? "fill-amber-400 text-amber-400" : "text-muted")} />
            <span className="sr-only">{n} star{n > 1 ? "s" : ""}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
