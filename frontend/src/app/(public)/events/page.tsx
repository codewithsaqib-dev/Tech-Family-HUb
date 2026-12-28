import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { EventsList } from "@/components/sections/events/EventsList";

export const metadata: Metadata = { title: "Events", description: "Online sessions, workshops, hackathons and meetups by Tech Family Hub." };

export default function EventsPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Events" title="Sessions, workshops and hackathons" text="Free to join. Register, get a QR code for the door, and a certificate after you attend." />
      <EventsList />
    </section>
  );
}
