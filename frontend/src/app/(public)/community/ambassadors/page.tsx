import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { AmbassadorsView } from "@/components/sections/community/AmbassadorsView";

export const metadata: Metadata = { title: "Campus Ambassadors" };

export default function AmbassadorsPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Campus Ambassadors" title="Our people at every university" text="Students who bring Tech Family Hub to their campus." />
      <AmbassadorsView />
    </section>
  );
}
