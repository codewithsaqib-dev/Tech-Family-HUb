import {
  BookOpen,
  Briefcase,
  CalendarDays,
  Star,
  Tag,
  Users,
} from "lucide-react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";
import {
  FeatureCard,
  type FeatureCardProps,
} from "@/components/sections/shared/FeatureCard";

const BENEFITS: FeatureCardProps[] = [
  {
    icon: Briefcase,
    title: "Verified Jobs & Internships",
    text: "Every opportunity is checked by our team before it goes live.",
  },
  {
    icon: Users,
    title: "Collaboration & Team-ups",
    text: "Find teammates for projects, startups and hackathons.",
  },
  {
    icon: Star,
    title: "Project & Portfolio Showcase",
    text: "Share your GitHub and portfolio, and get real feedback.",
  },
  {
    icon: BookOpen,
    title: "Learning & Mentorship",
    text: "Learn from seniors through sessions, tips and resources.",
  },
  {
    icon: Tag,
    title: "Clients & Freelance Work",
    text: "Connect freelancers with genuine clients and projects.",
  },
  {
    icon: CalendarDays,
    title: "Events, Sessions & Hackathons",
    text: "Online sessions, meetups and build challenges.",
  },
];

export function Benefits() {
  return (
    <section aria-labelledby="benefits-title" className="container section">
      <SectionHeading id="benefits-title" title="What you get" />
      <Stagger as="ul" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {BENEFITS.map((b) => (
          <StaggerItem as="li" key={b.title}>
            <FeatureCard {...b} />
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
