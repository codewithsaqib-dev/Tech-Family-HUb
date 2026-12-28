import type { ReactNode } from "react";
import { FadeUp } from "@/components/motion/FadeUp";

export interface DocSection {
  title: string;
  body: ReactNode;
}

interface DocPageProps {
  title: string;
  intro?: ReactNode;
  updated?: string;
  sections: ReadonlyArray<DocSection>;
  footer?: ReactNode;
}

/** Shared layout for text pages: Terms, Guidelines, Stay safe. */
export function DocPage({
  title,
  intro,
  updated,
  sections,
  footer,
}: DocPageProps) {
  return (
    <section className="container max-w-[760px] py-12 md:py-16">
      <FadeUp>
        <h1 className="hero-title">{title}</h1>
        {intro && (
          <p className="mt-4 text-[15px] leading-relaxed text-ink">{intro}</p>
        )}
        {updated && (
          <p className="mt-3 text-sm text-muted">Last updated: {updated}</p>
        )}
      </FadeUp>
      <FadeUp delay={0.1} className="mt-8">
        <article className="glass-card space-y-8 p-6 sm:p-8">
          {sections.map((s, i) => (
            <section key={s.title} aria-labelledby={`doc-${i}`}>
              <h2
                id={`doc-${i}`}
                className="font-heading text-lg font-semibold text-white"
              >
                {s.title}
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
                {s.body}
              </div>
            </section>
          ))}
          {footer}
        </article>
      </FadeUp>
    </section>
  );
}
