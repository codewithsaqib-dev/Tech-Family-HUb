import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/constants";
import { DocPage, type DocSection } from "@/components/sections/shared/DocPage";

export const metadata: Metadata = {
  title: "Stay safe from job scams",
  description:
    "Never pay to apply. How to spot fake jobs and how to report them on Tech Family Hub.",
};

const SECTIONS: ReadonlyArray<DocSection> = [
  {
    title: "Rule number one: never pay to apply",
    body: (
      <p>
        A real employer never asks you for a registration, training, processing
        or security fee. If anyone asks for money before or after an interview,
        it is a scam, even if they say it is refundable.
      </p>
    ),
  },
  {
    title: "Warning signs",
    body: (
      <ul>
        <li>
          Very high pay for very little work, or &quot;earn daily from
          home&quot; promises.
        </li>
        <li>
          No interview, or an &quot;interview&quot; only on WhatsApp text.
        </li>
        <li>
          They ask for your CNIC picture, bank details, OTP codes or passwords
          early on.
        </li>
        <li>Pressure to decide today, or to keep the offer secret.</li>
        <li>
          Email from a free address (Gmail, Yahoo) for a company that claims to
          be big.
        </li>
        <li>
          Spelling mistakes, no office address, no website, no LinkedIn page.
        </li>
      </ul>
    ),
  },
  {
    title: "Check before you share anything",
    body: (
      <ul>
        <li>
          Search the company name with &quot;scam&quot; or &quot;reviews&quot;.
        </li>
        <li>
          Look for a real website, office address and LinkedIn page with real
          employees.
        </li>
        <li>Ask a senior in the community if you are unsure.</li>
      </ul>
    ),
  },
  {
    title: "How we protect you",
    body: (
      <p>
        Every post on Tech Family Hub is checked by our team before it goes
        live. Posts that use common scam words are held for a closer look. Posts
        reported by several members are hidden until we check them.
      </p>
    ),
  },
  {
    title: "Report it",
    body: (
      <p>
        Press <strong className="text-white">Report</strong> on the post, or
        email{" "}
        <a href={`mailto:${SITE.email}`} className="text-link">
          {SITE.email}
        </a>
        . If you have already lost money, report it to the FIA Cybercrime Wing
        as well.{" "}
        <Link href="/opportunities" className="text-link">
          Back to opportunities
        </Link>
      </p>
    ),
  },
];

export default function StaySafePage() {
  return (
    <DocPage
      title="Stay safe from job scams"
      intro="Fake jobs waste your time and can cost you money. Here is how to spot them."
      sections={SECTIONS}
    />
  );
}
