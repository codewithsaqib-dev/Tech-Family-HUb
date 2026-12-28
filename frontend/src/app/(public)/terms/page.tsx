import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/constants";
import { DocPage, type DocSection } from "@/components/sections/shared/DocPage";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "The rules for using Tech Family Hub: accounts, posting opportunities, fake jobs and our responsibilities.",
};

const SECTIONS: ReadonlyArray<DocSection> = [
  {
    title: "1. Who can use Tech Family Hub",
    body: (
      <p>
        You must be at least {SITE.minimumAge} years old to create an account.
        You agree to give true information about yourself or your company, and
        to keep your password private. One person, one account.
      </p>
    ),
  },
  {
    title: "2. Posting opportunities",
    body: (
      <ul>
        <li>Only verified company accounts and client accounts can post.</li>
        <li>
          Every post is checked by our team before it goes live, and again every
          time it is edited.
        </li>
        <li>
          Posts must be real, current and describe the work, location and how to
          apply honestly.
        </li>
        <li>
          <strong className="text-white">
            Asking applicants for any fee, deposit or payment is not allowed.
          </strong>{" "}
          This includes registration, training, processing or security fees.
        </li>
        <li>
          We may edit the wording of a post for clarity, reject it, or take it
          down at any time.
        </li>
      </ul>
    ),
  },
  {
    title: "3. Fake jobs and scams",
    body: (
      <p>
        Members can report any post. Posts with several reports are hidden until
        our team checks them. Accounts that post fake jobs, ask for money or
        mislead members are suspended, and we may share details with the
        authorities where the law requires it.{" "}
        <Link href="/stay-safe" className="text-link">
          How to spot fake jobs
        </Link>
        .
      </p>
    ),
  },
  {
    title: "4. Community behaviour",
    body: (
      <p>
        Be respectful. No spam, harassment, hate speech, adult content or
        sharing other people&apos;s personal details. The full rules are in our{" "}
        <Link href="/guidelines" className="text-link">
          community guidelines
        </Link>
        .
      </p>
    ),
  },
  {
    title: "5. Your account and data",
    body: (
      <p>
        You can change your password or delete your account at any time from
        Settings. How we handle your data is explained in our{" "}
        <Link href="/privacy" className="text-link">
          privacy policy
        </Link>
        . We may suspend or close accounts that break these terms.
      </p>
    ),
  },
  {
    title: "6. Our responsibility",
    body: (
      <p>
        We check posts carefully, but we are a community platform, not an
        employer or recruitment agency. Hiring decisions, contracts and payments
        are between you and the company or client. Always do your own checks
        before sharing documents or starting work. Tech Family Hub is provided
        free of charge and &quot;as is&quot;.
      </p>
    ),
  },
  {
    title: "7. Changes and contact",
    body: (
      <p>
        We may update these terms; the date above shows the latest version.
        Questions:{" "}
        <a href={`mailto:${SITE.email}`} className="text-link">
          {SITE.email}
        </a>
        .
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <DocPage
      title="Terms & Conditions"
      intro="By creating an account or posting on Tech Family Hub you agree to these terms."
      updated={SITE.termsUpdated}
      sections={SECTIONS}
    />
  );
}
