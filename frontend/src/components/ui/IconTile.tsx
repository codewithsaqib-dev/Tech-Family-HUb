import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type Tone = "blue" | "orange";

interface IconTileProps {
  icon: LucideIcon;
  tone?: Tone;
  size?: "md" | "lg";
  className?: string;
}

/** Flat 2D tile: tinted background, 1px tinted border, outline icon. */
export function IconTile({
  icon: Icon,
  tone = "blue",
  size = "md",
  className,
}: IconTileProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "icon-tile",
        tone === "orange" ? "icon-tile-orange" : "icon-tile-blue",
        size === "lg" && "icon-tile-lg",
        className,
      )}
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </span>
  );
}
