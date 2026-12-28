import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GigView } from "@/components/sections/freelance/GigView";

export const metadata: Metadata = { title: "Service" };

export default function Page({ params }: { params: { id: string } }) {
  return (
    <section className="container py-10 md:py-14">
      <Link href="/freelance?tab=services" className="text-link mb-4 inline-flex items-center gap-1 text-sm"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> All services</Link>
      <GigView id={params.id} />
    </section>
  );
}
