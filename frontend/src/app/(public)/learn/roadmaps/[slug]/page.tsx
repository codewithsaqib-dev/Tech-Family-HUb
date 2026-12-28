import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RoadmapView } from "@/components/sections/learn/RoadmapView";

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  return { title: `${params.slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} roadmap` };
}

export default function RoadmapPage({ params }: { params: { slug: string } }) {
  return (
    <section className="container max-w-[860px] py-10 md:py-14">
      <Link href="/learn?tab=roadmaps" className="text-link mb-4 inline-flex items-center gap-1 text-sm"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> All roadmaps</Link>
      <RoadmapView slug={params.slug} />
    </section>
  );
}
