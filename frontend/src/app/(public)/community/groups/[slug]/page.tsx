import type { Metadata } from "next";
import { GroupView } from "@/components/sections/community/GroupView";

export const metadata: Metadata = { title: "Group" };

export default function GroupPage({ params }: { params: { slug: string } }) {
  return (
    <section className="container py-10 md:py-14">
      <GroupView slug={params.slug} />
    </section>
  );
}
