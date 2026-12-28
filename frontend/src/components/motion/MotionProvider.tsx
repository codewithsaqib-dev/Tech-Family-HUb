"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/** Framer Motion follows the OS "reduce motion" setting, or the site's own setting (#128 #129). */
export function MotionProvider({ children, calm }: { children: ReactNode; calm?: boolean }) {
  return <MotionConfig reducedMotion={calm ? "always" : "user"}>{children}</MotionConfig>;
}
