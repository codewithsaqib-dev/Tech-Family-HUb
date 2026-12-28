"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { fadeUp, inViewOnce } from "@/lib/motion";

interface FadeUpProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/** Fades its content up the first time it scrolls into view. */
export function FadeUp({ children, className, delay = 0 }: FadeUpProps) {
  return (
    <motion.div
      className={className}
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={inViewOnce}
      transition={delay ? { delay } : undefined}
    >
      {children}
    </motion.div>
  );
}
