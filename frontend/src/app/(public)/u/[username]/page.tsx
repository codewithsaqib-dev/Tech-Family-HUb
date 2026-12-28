import type { Metadata } from "next";
import { fetchPublicProfile } from "@/lib/server-api";
import { PublicProfileView } from "@/components/sections/people/PublicProfileView";

export async function generateMetadata({ params }: { params: { username: string } }): Promise<Metadata> {
  const p = await fetchPublicProfile(params.username);
  if (!p) return { title: "Profile", robots: { index: false } };
  const description = p.headline ?? `${p.full_name} on Tech Family Hub`;
  return {
    title: p.full_name,
    description,
    openGraph: { title: `${p.full_name} | Tech Family Hub`, description, type: "profile" },
  };
}

export default function PublicProfilePage({ params }: { params: { username: string } }) {
  return (
    <section className="container max-w-5xl py-10 md:py-14">
      <PublicProfileView username={params.username} />
    </section>
  );
}
