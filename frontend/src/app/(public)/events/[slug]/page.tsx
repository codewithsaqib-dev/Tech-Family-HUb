import type { Metadata } from "next";
import { EventView } from "@/components/sections/events/EventView";

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  return { title: params.slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) };
}

export default function EventPage({ params }: { params: { slug: string } }) {
  return (
    <section className="container py-10 md:py-14">
      <EventView slug={params.slug} />
    </section>
  );
}
