import { Briefcase, Star, Users } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { HeroOrbit } from "@/components/sections/shared/HeroOrbit";
import { FeatureCard } from "@/components/sections/shared/FeatureCard";

export function JoinSidebar() {
  return (
    <aside aria-label="Why join" className="flex flex-col gap-4">
      <Card padded={false} className="hidden overflow-hidden py-4 lg:block">
        <HeroOrbit compact />
      </Card>
      <FeatureCard
        inline
        icon={Briefcase}
        title="Verified jobs & internships"
      />
      <FeatureCard inline icon={Users} title="Collaboration & mentorship" />
      <FeatureCard inline icon={Star} title="Showcase your projects" />
    </aside>
  );
}
