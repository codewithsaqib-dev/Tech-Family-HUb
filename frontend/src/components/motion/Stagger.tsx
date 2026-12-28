"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { inViewOnce, stagger } from "@/lib/motion";

/** Grid/list wrapper: children wrapped in <StaggerItem> fade up one after another. */
export function Stagger({
  children,
  className,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "ul" | "ol";
}) {
  const Component =
    as === "ul" ? motion.ul : as === "ol" ? motion.ol : motion.div;
  return (
    <Component
      className={className}
      variants={stagger}
      initial="hidden"
      whileInView="show"
      viewport={inViewOnce}
    >
      {children}
    </Component>
  );
}
