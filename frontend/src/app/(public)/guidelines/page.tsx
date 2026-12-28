import type { Metadata } from "next";
import { SITE } from "@/lib/constants";
import { DocPage, type DocSection } from "@/components/sections/shared/DocPage";

export const metadata: Metadata = {
  title: "Community guidelines",
  description: "How we keep Pakistan's Tech Family friendly, useful and safe.",
};

const SECTIONS: ReadonlyArray<DocSection> = [
  {
    title: "Be kind and respectful",
    body: (
      <p>
        Everyone was a beginner once. No insults, harassment, hate speech or
        personal attacks, online or at events.
      </p>
    ),
  },
  {
    title: "Share real, useful things",
    body: (
      <ul>
        <li>
          Only genuine jobs, internships and projects. Never ask anyone for
          money to apply.
        </li>
        <li>No spam, chain messages, adult content or unrelated promotions.</li>
        <li>Give credit when you share someone else&apos;s work.</li>
      </ul>
    ),
  },
  {
    title: "Protect privacy",
    body: (
      <p>
        Do not share other people&apos;s phone numbers, emails, photos or
        documents without their permission.
      </p>
    ),
  },
  {
    title: "Introduce yourself",
    body: (
      <p>
        When you join the WhatsApp Community, say hello with your name, city and
        tech field so others can connect with you.
      </p>
    ),
  },
  {
    title: "Report problems",
    body: (
      <p>
        Use the Report button on any post, or email{" "}
        <a href={`mailto:${SITE.email}`} className="text-link">
          {SITE.email}
        </a>
        . Breaking these guidelines can lead to removal from the community.
      </p>
    ),
  },
];

export default function GuidelinesPage() {
  return (
    <DocPage
      title="Community guidelines"
      intro="A few simple rules that keep Pakistan's Tech Family useful and safe for everyone."
      sections={SECTIONS}
    />
  );
}
