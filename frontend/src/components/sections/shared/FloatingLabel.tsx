import {
  Briefcase,
  Check,
  Code2,
  Heart,
  MapPin,
  PenTool,
  ShieldCheck,
  Sparkles,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { IconTile, type Tone } from "@/components/ui/IconTile";

export type LabelPosition =
  "top-left" | "top-right" | "mid-left" | "mid-right" | "bottom-left";

const POSITION: Record<LabelPosition, string> = {
  "top-left": "left-0 top-3 sm:-left-4",
  "top-right": "right-0 top-5 sm:-right-2",
  "mid-left": "left-0 top-[46%]",
  "mid-right": "right-0 top-[40%] sm:-right-4",
  "bottom-left": "bottom-6 left-2",
};

/** Icons by name, so server pages can pass labels to this client-side hero. */
const ICONS = {
  code: Code2,
  sparkles: Sparkles,
  pen: PenTool,
  heart: Heart,
  pin: MapPin,
  briefcase: Briefcase,
  check: Check,
  tag: Tag,
  shield: ShieldCheck,
} satisfies Record<string, LucideIcon>;

export type LabelIcon = keyof typeof ICONS;

export interface FloatingLabelProps {
  icon: LabelIcon;
  tone?: Tone;
  text: string;
  position: LabelPosition;
  /** 0, 1 or 2: offsets the bob so labels don't move in sync. */
  phase?: 0 | 1 | 2;
}

export function FloatingLabel({
  icon,
  tone = "blue",
  text,
  position,
  phase = 0,
}: FloatingLabelProps) {
  return (
    <div
      className={cn(
        "floating-label animate-bob",
        phase === 1 && "animation-delay-1",
        phase === 2 && "animation-delay-2",
        POSITION[position],
      )}
    >
      <IconTile icon={ICONS[icon]} tone={tone} className="h-8 w-8" />
      <span>{text}</span>
    </div>
  );
}
