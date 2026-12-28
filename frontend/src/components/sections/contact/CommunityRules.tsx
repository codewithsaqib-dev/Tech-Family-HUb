import { SectionHeading } from "@/components/ui/SectionHeading";
import { WarningCard } from "@/components/ui/WarningCard";
import { FadeUp } from "@/components/motion/FadeUp";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";
import { StepCard } from "@/components/sections/shared/StepCard";

const RULES: ReadonlyArray<{ title: string; text: string }> = [
  { title: "Respect everyone", text: "No abuse, hate speech or bullying." },
  {
    title: "Tech-related posts only",
    text: "Technology, jobs, internships, projects and learning.",
  },
  { title: "No spam", text: "No repeated posts or mass tagging." },
  {
    title: "No fake jobs or scams",
    text: "Violators are removed permanently.",
  },
  {
    title: "Self-promotion on Showcase Friday",
    text: "Share services and portfolios in Showcase posts only.",
  },
  {
    title: "No selling courses",
    text: "No paid groups or courses without admin approval.",
  },
  {
    title: "Protect privacy",
    text: "Never share other people's personal information.",
  },
  {
    title: "Admins' decision is final",
    text: "Our team keeps the community safe for everyone.",
  },
];

export function CommunityRules() {
  return (
    <section
      id="rules"
      aria-labelledby="rules-title"
      className="container section scroll-mt-20"
    >
      <SectionHeading
        id="rules-title"
        title="Community Rules"
        aside="Same rules on our website, WhatsApp and Facebook."
      />
      <Stagger as="ol" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {RULES.map((r, i) => (
          <StaggerItem as="li" key={r.title}>
            <StepCard
              number={i + 1}
              title={r.title}
              text={r.text}
              layout="top"
            />
          </StaggerItem>
        ))}
      </Stagger>
      <FadeUp className="mt-10">
        <WarningCard>
          <strong className="font-semibold text-white">
            All job posts are verified by our team.
          </strong>{" "}
          Never pay any fee for a job. If anyone asks for money, report it to an
          admin.
        </WarningCard>
      </FadeUp>
    </section>
  );
}
