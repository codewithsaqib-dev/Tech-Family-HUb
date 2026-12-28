import type { Metadata } from "next";
import { CompanyPage } from "@/components/sections/jobs3/CompanyPage";

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const name = params.slug.replace(/-/g, " ");
  return { title: name.replace(/\b\w/g, (c) => c.toUpperCase()), description: `Jobs, internships and company details of ${name} on Tech Family Hub.` };
}

export default function CompanyPublicPage({ params }: { params: { slug: string } }) {
  return (
    <section className="container max-w-6xl py-10 md:py-14">
      <CompanyPage slug={params.slug} />
    </section>
  );
}
