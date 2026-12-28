import {
  Asterisk,
  BarChart3,
  Bot,
  Cloud,
  Code2,
  Cpu,
  Layers,
  MessageCircle,
  Monitor,
  Network,
  PenTool,
  Server,
  ShieldCheck,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { IconTile, type Tone } from "@/components/ui/IconTile";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";

const FIELD_CARDS: ReadonlyArray<{
  title: string;
  icon: LucideIcon;
  tone?: Tone;
}> = [
  { title: "Software Engineering", icon: Code2 },
  { title: "Computer Science", icon: Cpu },
  { title: "Information Technology", icon: Server },
  { title: "Artificial Intelligence", icon: Asterisk },
  { title: "Data Science", icon: BarChart3 },
  { title: "Prompt Engineering", icon: MessageCircle },
  { title: "Deep Learning", icon: Layers },
  { title: "Cloud & DevOps", icon: Cloud },
  { title: "Networking", icon: Network },
  { title: "Cybersecurity", icon: ShieldCheck },
  { title: "Robotics & IoT", icon: Bot },
  { title: "UI/UX & Graphic Design", icon: PenTool },
  { title: "Web & Mobile Development", icon: Smartphone },
  { title: "Computer Operators & IT Support", icon: Monitor },
];

export function FieldsGrid() {
  return (
    <section aria-labelledby="fields-title" className="container section">
      <SectionHeading id="fields-title" title="Fields we cover" />
      <Stagger
        as="ul"
        className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4"
      >
        {FIELD_CARDS.map((f) => (
          <StaggerItem as="li" key={f.title}>
            <Card lift className="h-full p-4 sm:p-5">
              <IconTile icon={f.icon} tone={f.tone} />
              <h3 className="mt-4 font-heading text-sm font-semibold leading-snug text-white sm:text-[15px]">
                {f.title}
              </h3>
            </Card>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
