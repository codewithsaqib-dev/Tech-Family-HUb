import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { EventsMap } from "@/components/sections/fixlist2/EventsMap";

export const metadata: Metadata = {
  title: "Map of tech events in Pakistan",
  description: "Upcoming tech events across Pakistan on one map: sessions, workshops, hackathons and meetups near you.",
};

export default function EventsMapPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Events" title="Tech events across Pakistan" text="Our own events and ones by others, on one map. Filter by city, field and date, or see what is near you." />
      <EventsMap />
    </section>
  );
}
