import type { Metadata } from "next";
import { PostView } from "@/components/sections/community/PostView";

export const metadata: Metadata = { title: "Community post" };

export default function PostPage({ params }: { params: { id: string } }) {
  return (
    <section className="container max-w-4xl py-10 md:py-14">
      <PostView id={params.id} />
    </section>
  );
}
