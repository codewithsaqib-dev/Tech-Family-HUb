import { BookOpen, Heart, ShieldCheck, Users } from "lucide-react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";
import {
  FeatureCard,
  type FeatureCardProps,
} from "@/components/sections/shared/FeatureCard";

const VALUES: FeatureCardProps[] = [
  {
    icon: ShieldCheck,
    title: "Trust",
    text: "Verified opportunities, no scams.",
  },
  {
    icon: BookOpen,
    title: "Learning",
    text: "Everyone grows, from beginner to expert.",
  },
  { icon: Users, title: "Collaboration", text: "Build together, not alone." },
  {
    icon: Heart,
    title: "Respect",
    text: "A safe and welcoming space for all.",
  },
];

export function Values() {
  return (
    <section aria-labelledby="values-title" className="container section">
      <SectionHeading id="values-title" title="Our values" />
      <Stagger as="ul" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {VALUES.map((v) => (
          <StaggerItem as="li" key={v.title}>
            <FeatureCard {...v} />
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
