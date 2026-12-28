import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProjectView } from "@/components/sections/freelance/ProjectView";

export const metadata: Metadata = { title: "Client project" };

export default function Page({ params }: { params: { id: string } }) {
  return (
    <section className="container py-10 md:py-14">
      <Link href="/freelance" className="text-link mb-4 inline-flex items-center gap-1 text-sm"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> All projects</Link>
      <ProjectView id={params.id} />
    </section>
  );
}
