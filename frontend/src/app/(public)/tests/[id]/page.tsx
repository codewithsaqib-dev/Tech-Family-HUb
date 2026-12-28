import type { Metadata } from "next";
import { TestRunner } from "@/components/sections/tests/TestRunner";

export const metadata: Metadata = { title: "Skill test", robots: { index: false } };

export default function TestPage({ params }: { params: { id: string } }) {
  return (
    <section className="container max-w-3xl py-10 md:py-14">
      <TestRunner id={params.id} />
    </section>
  );
}
