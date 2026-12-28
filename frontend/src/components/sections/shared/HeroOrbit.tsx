"use client";

import { motion } from "framer-motion";
import { fadeIn } from "@/lib/motion";
import { cn } from "@/lib/cn";
import {
  FloatingLabel,
  type FloatingLabelProps,
} from "@/components/sections/shared/FloatingLabel";

interface HeroOrbitProps {
  labels?: FloatingLabelProps[];
  className?: string;
  /** Compact version without labels (Join page side card). */
  compact?: boolean;
}

/** Decorative orbit: glow, two rings, solid core and floating labels. */
export function HeroOrbit({
  labels = [],
  className,
  compact = false,
}: HeroOrbitProps) {
  return (
    <motion.div
      aria-hidden="true"
      variants={fadeIn}
      initial="hidden"
      animate="show"
      className={cn(
        "relative mx-auto",
        compact
          ? "h-[150px] w-full"
          : "h-[250px] w-full max-w-[320px] sm:h-[270px]",
        className,
      )}
    >
      <div className="absolute left-1/2 top-1/2 h-[230px] w-[230px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-orb sm:h-[260px] sm:w-[260px]" />
      <div className="orbit-ring left-1/2 top-1/2 h-[200px] w-[200px] -translate-x-1/2 -translate-y-1/2 border-electric/15 bg-electric/[0.04] sm:h-[220px] sm:w-[220px]" />
      <div
        className={cn(
          "orbit-ring left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
          compact
            ? "h-[110px] w-[110px]"
            : "h-[150px] w-[150px] sm:h-[165px] sm:w-[165px]",
        )}
      />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div
          className={cn(
            "orbit-core relative animate-pulse-soft",
            compact ? "h-14 w-14" : "h-[68px] w-[68px] sm:h-[74px] sm:w-[74px]",
          )}
        />
      </div>
      {labels.map((label) => (
        <FloatingLabel key={label.text} {...label} />
      ))}
    </motion.div>
  );
}
