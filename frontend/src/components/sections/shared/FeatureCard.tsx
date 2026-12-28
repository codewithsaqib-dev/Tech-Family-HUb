import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/Card";
import { IconTile, type Tone } from "@/components/ui/IconTile";

export interface FeatureCardProps {
  icon: LucideIcon;
  tone?: Tone;
  title: string;
  text?: string;
  className?: string;
  /** Horizontal layout: icon left, title right (Join sidebar). */
  inline?: boolean;
}

export function FeatureCard({
  icon,
  tone = "blue",
  title,
  text,
  className,
  inline = false,
}: FeatureCardProps) {
  if (inline) {
    return (
      <Card lift className={cn("flex items-center gap-4", className)}>
        <IconTile icon={icon} tone={tone} size="lg" />
        <h3 className="font-heading text-[15px] font-semibold leading-snug text-white">
          {title}
        </h3>
      </Card>
    );
  }

  return (
    <Card lift className={cn("h-full", className)}>
      <IconTile icon={icon} tone={tone} />
      <h3 className="mt-4 font-heading text-[15px] font-semibold leading-snug text-white">
        {title}
      </h3>
      {text && (
        <p className="mt-2.5 text-[13px] leading-relaxed text-muted">{text}</p>
      )}
    </Card>
  );
}
