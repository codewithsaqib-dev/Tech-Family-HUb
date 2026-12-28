import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { PageHero } from "@/components/sections/shared/PageHero";
import { CtaStrip } from "@/components/sections/shared/CtaStrip";
import { MissionVision } from "@/components/sections/about/MissionVision";
import { Values } from "@/components/sections/about/Values";
import { TeamGrid } from "@/components/sections/about/TeamGrid";

export const metadata: Metadata = {
  title: "About",
  description:
    "Started in Swat, built for all of Pakistan's tech people. Meet the team behind Tech Family Hub.",
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Our story"
        title="About Tech Family Hub"
        text="Started in Swat, built for all of Pakistan's tech people. We bring students, developers, designers, AI and IT professionals, freelancers and software houses together in one trusted community."
        labels={[
          {
            icon: "heart",
            tone: "orange",
            text: "Founded 2026",
            position: "top-right",
          },
          {
            icon: "pin",
            text: "Mingora, Swat",
            position: "bottom-left",
            phase: 1,
          },
        ]}
      />
      <MissionVision />
      <Values />
      <TeamGrid />
      <div className="container pb-16 pt-6">
        <CtaStrip
          title="Be part of Pakistan's Tech Family"
          text="Join students and professionals from all over Pakistan."
          action={
            <ButtonLink href="/join" variant="join">
              Join Now
            </ButtonLink>
          }
        />
      </div>
    </>
  );
}
