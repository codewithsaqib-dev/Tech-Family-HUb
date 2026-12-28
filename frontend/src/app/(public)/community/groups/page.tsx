import type { Metadata } from "next";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { GroupsList } from "@/components/sections/community/GroupsList";

export const metadata: Metadata = { title: "Groups & chapters" };

export default function GroupsPage() {
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Groups" title="Study groups, city chapters and circles" text="Learn together, meet locally, and find your people." />
      <GroupsList />
    </section>
  );
}
