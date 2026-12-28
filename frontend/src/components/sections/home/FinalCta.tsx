import { ButtonLink } from "@/components/ui/ButtonLink";
import { FadeUp } from "@/components/motion/FadeUp";
import { SupportButtons } from "@/components/sections/shared/SupportButtons";

export function FinalCta() {
  return (
    <section
      aria-labelledby="final-cta-title"
      className="container py-16 text-center md:py-20"
    >
      <FadeUp>
        <h2
          id="final-cta-title"
          className="font-heading text-[1.75rem] font-bold leading-tight text-white sm:text-4xl"
        >
          Join Pakistan&apos;s Tech Family Today
        </h2>
        <p className="mt-3 text-ink/90">Together we learn, together we grow.</p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          <ButtonLink href="/join" variant="join">
            Join Now
          </ButtonLink>
          {/* Fix List 2 #14 */}
          <SupportButtons />
        </div>
      </FadeUp>
    </section>
  );
}
