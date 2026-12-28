import Link from "next/link";
import { Card } from "@/components/ui/Card";

/** #23: how much of the career profile is filled in, with hints. */
export function CompletenessBar({
  percent,
  missing,
  compact,
}: {
  percent: number;
  missing: string[];
  compact?: boolean;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-heading text-base font-semibold text-white">
          Profile {percent}% complete
        </h2>
        {compact && (
          <Link href="/dashboard/career" className="text-sm text-electric hover:underline">
            Complete profile
          </Link>
        )}
      </div>
      <progress
        className="progress mt-3"
        value={percent}
        max={100}
        aria-label={`Profile ${percent}% complete`}
      />
      {missing.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {missing.slice(0, compact ? 3 : 10).map((m) => (
            <li key={m} className="rounded-full border border-line px-3 py-1 text-xs text-muted">
              {m}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
