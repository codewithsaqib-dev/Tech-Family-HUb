import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/Card";
import type { Tone } from "@/components/ui/IconTile";

export interface StepCardProps {
  number: number;
  title: string;
  text: string;
  tone?: Tone;
  /** "side": number left of text (How to join). "top": number above (Community rules). */
  layout?: "side" | "top";
}

export function StepCard({
  number,
  title,
  text,
  tone = "blue",
  layout = "side",
}: StepCardProps) {
  const badge = (
    <span
      aria-hidden="true"
      className={cn(
        "icon-tile h-9 w-9 font-heading text-sm font-semibold",
        tone === "orange" ? "icon-tile-orange" : "icon-tile-blue",
      )}
    >
      {number}
    </span>
  );

  return (
    <Card
      lift
      className={cn("h-full", layout === "side" && "flex items-start gap-4")}
    >
      {badge}
      <div className={cn(layout === "top" && "mt-4")}>
        <h3 className="font-heading text-[15px] font-semibold leading-snug text-white">
          <span className="sr-only">Step {number}: </span>
          {title}
        </h3>
        <p
          className={cn(
            "text-[13px] leading-relaxed text-muted",
            layout === "top" ? "mt-2.5" : "mt-1",
          )}
        >
          {text}
        </p>
      </div>
    </Card>
  );
}
