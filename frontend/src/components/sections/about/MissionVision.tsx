import { Eye, Target } from "lucide-react";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";
import { FeatureCard } from "@/components/sections/shared/FeatureCard";

export function MissionVision() {
  return (
    <section aria-label="Mission and vision" className="container section">
      <Stagger className="grid gap-4 md:grid-cols-2">
        <StaggerItem>
          <FeatureCard
            icon={Target}
            title="Our Mission"
            text="Connect Pakistan's tech talent with learning, opportunities and each other."
          />
        </StaggerItem>
        <StaggerItem>
          <FeatureCard
            icon={Eye}
            title="Our Vision"
            text="Become Pakistan's most trusted tech community, and then go global."
          />
        </StaggerItem>
      </Stagger>
    </section>
  );
}
