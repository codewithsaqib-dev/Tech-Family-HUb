import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui/Eyebrow";

/** Plain page header for the Phase 3 pages (no animation, fast on slow phones). */
export function PageIntro({
  eyebrow,
  title,
  text,
  action,
}: {
  eyebrow: string;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="hero-title mt-3 text-3xl md:text-4xl">{title}</h1>
        {text && <p className="mt-3 text-muted">{text}</p>}
      </div>
      {action}
    </div>
  );
}
