import { FollowButton } from "@/components/sections/companies/FollowButton";
import { SimilarJobs } from "@/components/sections/opportunities/SimilarJobs";
import { hiringText, salaryText, workModeText } from "@/lib/jobs";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  CalendarClock,
  MapPin,
  Tag as TagIcon,
} from "lucide-react";
import { FIELD_LABEL, JOB_LEVEL_LABEL, OPPORTUNITY_TYPE_LABEL, SITE } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { fetchOpportunity } from "@/lib/server-api";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { WarningCard } from "@/components/ui/WarningCard";
import { OpportunityActions } from "@/components/sections/opportunities/OpportunityActions";
import { ReportButton } from "@/components/sections/opportunities/ReportButton";
import { ShareButtons } from "@/components/sections/opportunities/ShareButtons";
import type { Opportunity } from "@/types";

const siteUrl = () =>
  (process.env.NEXT_PUBLIC_SITE_URL || SITE.url).replace(/\/$/, "");

function summary(o: Opportunity): string {
  const text = o.description.replace(/\s+/g, " ").trim();
  return text.length > 155 ? `${text.slice(0, 152)}...` : text;
}

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const o = await fetchOpportunity(params.id);
  if (!o) return { title: "Opportunity not found", robots: { index: false } };
  const title = `${o.title} at ${o.company_name}`;
  const url = `${siteUrl()}/opportunities/${o.id}`;
  return {
    title,
    description: summary(o),
    alternates: { canonical: url },
    openGraph: {
      title,
      description: summary(o),
      url,
      type: "article",
      siteName: SITE.name,
    },
    twitter: { card: "summary", title, description: summary(o) },
  };
}

const EMPLOYMENT_TYPE: Record<Opportunity["type"], string> = {
  job: "FULL_TIME",
  internship: "INTERN",
  freelance: "CONTRACTOR",
  collaboration: "OTHER",
  scholarship: "OTHER",
  competition: "OTHER",
  fellowship: "OTHER",
  open_source: "VOLUNTEER",
  hiring_drive: "FULL_TIME",
};

/** #62 Google for Jobs: JobPosting structured data for real jobs and internships. */
function jobPostingJsonLd(o: Opportunity): string {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: o.title,
    description: o.description,
    datePosted: o.created_at.slice(0, 10),
    employmentType: EMPLOYMENT_TYPE[o.type],
    hiringOrganization: { "@type": "Organization", name: o.company_name },
    url: `${siteUrl()}/opportunities/${o.id}`,
    directApply: false,
  };
  if (o.deadline) data.validThrough = `${o.deadline}T23:59:59+05:00`;
  if (o.salary_min != null || o.salary_max != null) {
    data.baseSalary = {
      "@type": "MonetaryAmount",
      currency: o.salary_currency,
      value: { "@type": "QuantitativeValue", minValue: o.salary_min ?? undefined, maxValue: o.salary_max ?? undefined, unitText: "MONTH" },
    };
  }
  if (o.is_remote) {
    data.jobLocationType = "TELECOMMUTE";
    data.applicantLocationRequirements = {
      "@type": "Country",
      name: "Pakistan",
    };
  } else {
    data.jobLocation = {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: o.location,
        addressCountry: "PK",
      },
    };
  }
  // Escape "<" so a description can never close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** #31: every live job has its own shareable page. */
export default async function OpportunityPage({
  params,
}: {
  params: { id: string };
}) {
  const o = await fetchOpportunity(params.id);
  if (!o) notFound();
  const url = `${siteUrl()}/opportunities/${o.id}`;
  const isJob =
    o.type === "job" || o.type === "internship" || o.type === "freelance";

  return (
    <article
      className="container max-w-4xl py-10 md:py-14"
      aria-labelledby="opp-title"
    >
      {isJob && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jobPostingJsonLd(o) }}
        />
      )}

      <Link
        href="/opportunities"
        className="text-link inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        All opportunities
      </Link>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-center gap-2">
              <VerifiedBadge />
              <Badge tone="blue">{OPPORTUNITY_TYPE_LABEL[o.type]}</Badge>
              {o.level && <Badge tone="success">For: {JOB_LEVEL_LABEL[o.level]}</Badge>}
            </div>
            <div className="mt-5 flex items-start gap-4">
              <IconTile icon={Briefcase} size="lg" />
              <div className="min-w-0">
                <h1
                  id="opp-title"
                  className="font-heading text-2xl font-bold leading-tight text-white md:text-3xl"
                >
                  {o.title}
                </h1>
                <p className="mt-1 text-sm uppercase tracking-wide text-ink/80">
                  {o.company_slug ? (
                    <Link href={`/companies/${o.company_slug}`} className="hover:underline">{o.company_name}</Link>
                  ) : (
                    o.company_name
                  )}
                </p>
              </div>
            </div>
            <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
              <div className="flex items-center gap-2 text-ink">
                <MapPin aria-hidden="true" className="h-4 w-4 text-electric" />
                <dt className="sr-only">Location</dt>
                <dd>{o.location}</dd>
              </div>
              <div className="flex items-center gap-2 text-ink">
                <TagIcon aria-hidden="true" className="h-4 w-4 text-electric" />
                <dt className="sr-only">Field</dt>
                <dd>{FIELD_LABEL[o.field]}</dd>
              </div>
              <div className="flex items-center gap-2 text-ink">
                <CalendarClock
                  aria-hidden="true"
                  className="h-4 w-4 text-electric"
                />
                <dt className="sr-only">Deadline</dt>
                <dd>
                  {o.deadline
                    ? `Apply by ${formatDate(o.deadline)}`
                    : "Open until filled"}
                </dd>
              </div>
            </dl>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div className="text-ink"><dt className="text-xs text-muted">Work mode</dt><dd>{workModeText(o)}</dd></div>
              {salaryText(o) && (<div className="text-ink"><dt className="text-xs text-muted">Salary</dt><dd>{salaryText(o)}</dd></div>)}
              {hiringText(o) && (<div className="text-ink"><dt className="text-xs text-muted">Hiring process</dt><dd>{hiringText(o)}</dd></div>)}
            </dl>
          </Card>

          <Card as="section" aria-labelledby="opp-desc">
            <h2
              id="opp-desc"
              className="font-heading text-lg font-semibold text-white"
            >
              About this opportunity
            </h2>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink">
              {o.description}
            </p>
            <p className="mt-5 text-xs text-muted">
              Posted {formatDate(o.created_at)}
            </p>
          </Card>
        </div>

        <aside className="space-y-4" aria-label="Apply and share">
          <Card className="space-y-4">
            <OpportunityActions opportunity={o} />
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
                Share
              </p>
              <ShareButtons url={url} title={o.title} />
            </div>
            <div className="border-t border-line pt-3">
              <ReportButton opportunityId={o.id} title={o.title} />
            </div>
          </Card>
          {o.company_slug && o.company_id && (
            <Card className="flex items-center justify-between gap-3">
              <Link href={`/companies/${o.company_slug}`} className="text-sm text-electric hover:underline">About {o.company_name}</Link>
              <FollowButton targetId={o.company_id} initial={false} />
            </Card>
          )}
          <SimilarJobs id={o.id} />
          <WarningCard>
            <strong className="font-semibold text-white">Stay safe:</strong>{" "}
            never pay any fee to apply.{" "}
            <Link href="/stay-safe" className="text-link">
              How to spot fake jobs
            </Link>
          </WarningCard>
        </aside>
      </div>
    </article>
  );
}
