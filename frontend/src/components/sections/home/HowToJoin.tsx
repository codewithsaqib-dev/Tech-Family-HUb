import { SectionHeading } from "@/components/ui/SectionHeading";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";
import {
  StepCard,
  type StepCardProps,
} from "@/components/sections/shared/StepCard";

const STEPS: StepCardProps[] = [
  { number: 1, title: "Fill the join form", text: "It takes one minute." },
  {
    number: 2,
    title: "Join WhatsApp & Facebook",
    text: "Our WhatsApp Community and Facebook Group.",
  },
  {
    number: 3,
    title: "Introduce yourself",
    text: "Your name, city and tech field.",
  },
];

export function HowToJoin() {
  return (
    <section aria-labelledby="join-steps-title" className="container section">
      <SectionHeading id="join-steps-title" title="How to join" />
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
