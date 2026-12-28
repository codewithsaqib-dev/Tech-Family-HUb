"use client";

import { useSearchParams } from "next/navigation";
import type { ContentKind } from "@/types/phase3";
import { Accordion } from "@/components/ui/Accordion";
import { ContentList } from "@/components/sections/learn/ContentList";
import { RoadmapsList } from "@/components/sections/learn/RoadmapsList";
import { EventsList } from "@/components/sections/events/EventsList";

const TABS: Array<[string, string]> = [
  ["roadmaps", "Roadmaps"], ["resource", "Resources"], ["blog", "Blog"], ["project_idea", "Project ideas"],
  ["open_source", "Open source"], ["news", "Tech news"], ["recordings", "Session recordings"],
];

/** Fix List 2 #19: the learning sections open and close one under another (old ?tab= links still work). */
export function LearnHub() {
  const params = useSearchParams();
  const raw = params.get("tab");
  const linked = TABS.some(([k]) => k === raw) ? raw : null;
  return (
    <Accordion
      storageKey="learn"
      openKey={linked}
      defaultOpen={["roadmaps"]}
      items={TABS.map(([k, l]) => ({
        key: k,
        title: l,
        content: () =>
          k === "roadmaps" ? <RoadmapsList /> : k === "recordings" ? <EventsList initial="recordings" /> : <ContentList key={k} kind={k as ContentKind} />,
      }))}
    />
  );
}
