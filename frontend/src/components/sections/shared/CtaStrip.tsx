import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { FadeUp } from "@/components/motion/FadeUp";

interface CtaStripProps {
  title: string;
  text: string;
  action: ReactNode;
  className?: string;
  /** Stacked layout for narrow cards (Opportunities page). */
  stacked?: boolean;
}

export function CtaStrip({
  title,
  text,
  action,
  className,
  stacked = false,
}: CtaStripProps) {
  return (
    <FadeUp className={cn("h-full", className)}>
      <div
        className={cn(
          "cta-strip flex h-full gap-5 p-6",
          stacked
            ? "flex-col items-start justify-center"
            : "flex-col items-start sm:flex-row sm:items-center sm:justify-between sm:px-7",
        )}
      >
        <div>
          <h2 className="font-heading text-xl font-bold text-white sm:text-[1.35rem]">
            {title}
          </h2>
          <p className="mt-1.5 text-sm text-ink/80">{text}</p>
        </div>
        <div className="shrink-0">{action}</div>
      </div>
    </FadeUp>
  );
}
