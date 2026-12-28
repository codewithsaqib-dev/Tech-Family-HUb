import { SectionHeading } from "@/components/ui/SectionHeading";
import { FadeUp } from "@/components/motion/FadeUp";

const AUDIENCE = [
  "Students",
  "Professionals",
  "Freelancers",
  "Software Houses",
  "Clients & Businesses",
  "Startups",
];

export function Audience() {
  return (
    <section aria-labelledby="audience-title" className="container section">
      <SectionHeading id="audience-title" title="Who is it for" />
      <FadeUp>
        <ul className="flex flex-wrap gap-2.5">
          {AUDIENCE.map((a) => (
            <li key={a} className="chip chip-static">
              {a}
            </li>
          ))}
        </ul>
      </FadeUp>
    </section>
  );
}
