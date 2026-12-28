import { TEAM } from "@/lib/constants";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";
import { TeamCard } from "@/components/sections/about/TeamCard";

export function TeamGrid() {
  return (
    <section id="team" aria-labelledby="team-title" className="container section scroll-mt-24">
      <SectionHeading id="team-title" title="Founding team" />
      <Stagger as="ul" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TEAM.map((member) => (
          <StaggerItem as="li" key={member.role}>
            <TeamCard {...member} />
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
