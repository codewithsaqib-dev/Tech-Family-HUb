"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { fadeUp } from "@/lib/motion";

/**
 * Fade-up wrapper inside <Stagger>. It wraps the card instead of animating it,
 * so the card's CSS hover lift is not overridden by inline transforms.
 */
export function StaggerItem({
  children,
  className,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "li";
}) {
  const Component = as === "li" ? motion.li : motion.div;
  return (
    <Component className={className} variants={fadeUp}>
      {children}
    </Component>
  );
}
