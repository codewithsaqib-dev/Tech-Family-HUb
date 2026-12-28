import { Globe, LayoutGrid, ShieldCheck, Tag } from "lucide-react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";
import {
  FeatureCard,
  type FeatureCardProps,
} from "@/components/sections/shared/FeatureCard";

const REASONS: FeatureCardProps[] = [
  {
    icon: Tag,
    title: "Free to post",
    text: "No fees for companies, no fees for candidates.",
  },
  {
    icon: ShieldCheck,
    title: "Verified tech talent",
    text: "Members share their fields, level, GitHub and portfolio.",
  },
  {
    icon: LayoutGrid,
    title: "All tech fields",
    text: "Software, AI, data, cloud, networking, security, robotics and design.",
  },
  {
    icon: Globe,
    title: "Reach across Pakistan",
    text: "Website, WhatsApp Channel and Facebook Group, all at once.",
  },
];

export function WhyPost() {
  return (
    <section aria-labelledby="why-title" className="container section">
      <SectionHeading id="why-title" title="Why post with us" />
      <Stagger as="ul" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {REASONS.map((r) => (
          <StaggerItem as="li" key={r.title}>
            <FeatureCard {...r} />
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
