import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface SectionHeadingProps {
  id?: string;
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
}

export function SectionHeading({
  id,
  title,
  aside,
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {aside && <p className="text-sm text-muted">{aside}</p>}
    </div>
  );
}
