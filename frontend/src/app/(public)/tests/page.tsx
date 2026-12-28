import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { TestsBrowser } from "@/components/sections/tests/TestsBrowser";

export const metadata: Metadata = { title: "Skill tests", description: "Short skill tests. Pass to get a verified skill badge on your Tech Family Hub profile." };

export default function TestsPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Skill tests" title="Prove your skills" text="Pass a test to get a verified badge companies can trust. Tests are made by Tech Family Hub, companies and verified professionals." />
      <TestsBrowser />
    </section>
  );
}
