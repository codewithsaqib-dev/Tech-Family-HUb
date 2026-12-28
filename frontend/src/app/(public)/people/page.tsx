import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { PeopleDirectory } from "@/components/sections/people/PeopleDirectory";

export const metadata: Metadata = {
  title: "Find Talent",
  description: "Find students, developers, designers and freelancers from the Tech Family Hub community by field, skill and city.",
};

export default function PeoplePage({ searchParams }: { searchParams: { institution?: string } }) {
  const institution = searchParams.institution?.slice(0, 120);
  return (
    <section className="container py-10 md:py-14">
      <PageIntro
        eyebrow={institution ? "Alumni network" : "Find Talent · Members directory"}
        title={institution ? institution : "Find people from the community"}
        text={
          institution
            ? "Students and graduates of this university who chose to be listed. Reach out to seniors for advice and referrals."
            : "Only members who chose to be listed appear here. Phone numbers and emails are never shown."
        }
        action={
          <Link href="/people/alumni" className="btn btn-outline btn-sm">
            <GraduationCap aria-hidden="true" className="h-4 w-4" /> Alumni by university
          </Link>
        }
      />
      <PeopleDirectory institution={institution} />
    </section>
  );
}
