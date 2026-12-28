"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { fadeUp, heroStagger } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { HeroOrbit } from "@/components/sections/shared/HeroOrbit";
import type { FloatingLabelProps } from "@/components/sections/shared/FloatingLabel";

interface PageHeroProps {
  eyebrow: string;
  title: ReactNode;
  text?: ReactNode;
  actions?: ReactNode;
  extra?: ReactNode;
  labels?: FloatingLabelProps[];
  /** Centered text, no orbit (Join, Contact). */
  centered?: boolean;
}

export function PageHero({
  eyebrow,
  title,
  text,
  actions,
  extra,
  labels,
  centered = false,
}: PageHeroProps) {
  const copy = (
    <motion.div
      variants={heroStagger}
      initial="hidden"
      animate="show"
      className={cn(centered && "mx-auto max-w-2xl text-center")}
    >
      <motion.div variants={fadeUp}>
        <Eyebrow>{eyebrow}</Eyebrow>
      </motion.div>
      <motion.h1
        variants={fadeUp}
        className={cn("hero-title mt-3", centered && "md:text-5xl")}
      >
        {title}
      </motion.h1>
      {text && (
        <motion.p
          variants={fadeUp}
          className={cn(
            "hero-text mt-4",
            centered ? "mx-auto" : "max-w-[34rem]",
          )}
        >
          {text}
        </motion.p>
      )}
      {actions && (
        <motion.div variants={fadeUp} className="mt-7 flex flex-wrap gap-3">
          {actions}
        </motion.div>
      )}
      {extra && <motion.div variants={fadeUp}>{extra}</motion.div>}
    </motion.div>
  );

  if (centered) {
    return (
      <section className="container pb-8 pt-12 md:pb-10 md:pt-16">
        {copy}
      </section>
    );
  }

  return (
    <section className="container grid items-center gap-10 pb-8 pt-12 md:grid-cols-[1.35fr_0.65fr] md:gap-6 md:pb-10 md:pt-16 lg:grid-cols-[1.4fr_0.6fr]">
      {copy}
      <HeroOrbit labels={labels} />
    </section>
  );
}
