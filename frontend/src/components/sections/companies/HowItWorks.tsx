import { SectionHeading } from "@/components/ui/SectionHeading";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";
import {
  StepCard,
  type StepCardProps,
} from "@/components/sections/shared/StepCard";

const STEPS: StepCardProps[] = [
  {
    number: 1,
    title: "Submit your opportunity",
    text: "Fill the form below in two minutes.",
  },
  {
    number: 2,
    title: "Our team verifies it",
    text: "We check the company and details within 24-48 hours.",
  },
  {
    number: 3,
    title: "It goes live",
    text: "On our website, WhatsApp Channel and Facebook Group.",
  },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="container section">
      <SectionHeading id="how-title" title="How it works" />
      <Stagger as="ol" className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s) => (
          <StaggerItem as="li" key={s.number}>
            <StepCard {...s} />
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
