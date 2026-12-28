import { ButtonLink } from "@/components/ui/ButtonLink";
import { WarningCard } from "@/components/ui/WarningCard";
import { FadeUp } from "@/components/motion/FadeUp";
import { CtaStrip } from "@/components/sections/shared/CtaStrip";

export function SafetyNote() {
  return (
    <section
      aria-label="Post or report"
      className="container grid gap-4 pb-16 md:grid-cols-2 lg:grid-cols-3"
    >
      <CtaStrip
        stacked
        title="Hiring? Post for free"
        text="Reach students and professionals across Pakistan."
        action={
          <ButtonLink href="/for-companies#submit" size="sm">
            Post an Opportunity
          </ButtonLink>
        }
      />
      <FadeUp className="h-full">
        <WarningCard className="h-full">
          <strong className="font-semibold text-white">Stay safe:</strong> never
          pay any fee to apply for a job. Report suspicious posts to our team.
        </WarningCard>
      </FadeUp>
    </section>
  );
}
