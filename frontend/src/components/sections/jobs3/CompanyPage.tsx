"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CompanyInterviews } from "@/components/sections/fixlist2/CompanyInterviews";
import { BadgeCheck, Facebook, Github, Globe, Instagram, Linkedin, MapPin, Star } from "lucide-react";
import { api, errorMessage, fileUrl } from "@/lib/api";
import { companyApi } from "@/lib/endpoints/jobs";
import { FIELD_LABEL, JOB_WORK_MODE_LABEL } from "@/lib/constants";
import { salaryText } from "@/lib/jobs";
import { useAuth } from "@/hooks/useAuth";
import type { FieldKey, Opportunity } from "@/types";
import type { CompanyPublic } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { FollowButton } from "@/components/sections/companies/FollowButton";
import { CompanyLogo } from "@/components/sections/jobs3/CompanyLogo";

/** #32 public company page: details, open jobs, office photos and map (#40), culture (#105), reviews (#132). */
export function CompanyPage({ slug }: { slug: string }) {
  const { user } = useAuth();
  const [c, setC] = useState<CompanyPublic | null>(null);
  const [jobs, setJobs] = useState<Opportunity[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    companyApi.page(slug).then((page) => {
      setC(page);
      api.opportunities.list({ company: page.user_id, limit: 30 }).then((p) => setJobs(p.items)).catch(() => undefined);
    }).catch((e) => setError(errorMessage(e)));
  }, [slug, user?.id]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!c) return <Spinner />;
  const socials = [
    { href: c.website, label: "Website", Icon: Globe },
    { href: c.linkedin_page, label: "LinkedIn", Icon: Linkedin },
    { href: c.socials.facebook, label: "Facebook", Icon: Facebook },
    { href: c.socials.instagram, label: "Instagram", Icon: Instagram },
    { href: c.socials.github, label: "GitHub", Icon: Github },
  ].filter((s): s is { href: string; label: string; Icon: typeof Globe } => Boolean(s.href));

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start gap-5">
          <CompanyLogo id={c.logo_id} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2 font-heading text-2xl font-bold text-white">
              {c.company_name} <BadgeCheck aria-label="Verified company" className="h-6 w-6 text-sunset" />
            </h1>
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted">
              <MapPin aria-hidden="true" className="h-4 w-4" /> {[c.city, c.country].filter(Boolean).join(", ")}
              {c.work_mode && ` · ${JOB_WORK_MODE_LABEL[c.work_mode]}`}{c.team_size && ` · ${c.team_size} people`}{c.founded_year && ` · since ${c.founded_year}`}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.fields.map((f) => <Badge key={f}>{FIELD_LABEL[f as FieldKey] ?? f}</Badge>)}
              {c.offers_internships && <Badge tone="success">Offers internships</Badge>}
              {c.reviews.count ? <Badge tone="blue"><Star aria-hidden="true" className="mr-1 inline h-3 w-3" />{c.reviews.average?.toFixed(1)} ({c.reviews.count} reviews)</Badge> : null}
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <FollowButton targetId={c.user_id} initial={c.is_following} onChange={(n) => setC({ ...c, followers: n })} />
            <span className="text-xs text-muted">{c.followers} followers</span>
            {c.is_owner && <Link href="/dashboard/company/profile" className="text-xs text-electric hover:underline">Edit company profile</Link>}
          </div>
        </div>
        {c.about && <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-ink">{c.about}</p>}
        {socials.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-3">
            {socials.map(({ href, label, Icon }) => (
              <li key={label}><a href={href} target="_blank" rel="noreferrer nofollow" className="inline-flex items-center gap-1.5 text-sm text-electric hover:underline"><Icon aria-hidden="true" className="h-4 w-4" />{label}</a></li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Open opportunities ({jobs.length})</h2>
            {jobs.length === 0 ? <p className="text-sm text-muted">No open opportunities right now. Follow to get notified.</p> : (
              <ul className="divide-y divide-line">
                {jobs.map((o) => (
                  <li key={o.id} className="py-3">
                    <Link href={`/opportunities/${o.id}`} className="block hover:underline">
                      <p className="text-white">{o.title}</p>
                      <p className="text-xs text-muted">{[o.location, JOB_WORK_MODE_LABEL[o.work_mode], salaryText(o)].filter(Boolean).join(" · ")}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {(c.culture.benefits?.length || c.culture.office_life || c.culture.photo_ids?.length) ? (
            <Card>
              <h2 className="mb-3 font-heading text-base font-semibold text-white">Life at {c.company_name}</h2>
              {c.culture.benefits && c.culture.benefits.length > 0 && (
                <ul className="mb-3 flex flex-wrap gap-2">{c.culture.benefits.map((b) => <li key={b} className="rounded-full border border-line px-3 py-1 text-sm text-white">{b}</li>)}</ul>
              )}
              {c.culture.office_life && <p className="whitespace-pre-line text-sm text-ink">{c.culture.office_life}</p>}
              <Photos ids={c.culture.photo_ids ?? []} />
            </Card>
          ) : null}
          {c.office_photo_ids.length > 0 && (
            <Card>
              <h2 className="mb-3 font-heading text-base font-semibold text-white">Office</h2>
              <Photos ids={c.office_photo_ids} />
            </Card>
          )}
        </div>
        <aside className="space-y-6">
          {c.services.length > 0 && (
            <Card>
              <h2 className="mb-2 font-heading text-sm font-semibold text-white">Services</h2>
              <ul className="space-y-1 text-sm text-ink">{c.services.map((s) => <li key={s}>{s}</li>)}</ul>
            </Card>
          )}
          {c.hiring_roles.length > 0 && (
            <Card>
              <h2 className="mb-2 font-heading text-sm font-semibold text-white">Usually hires</h2>
              <ul className="space-y-1 text-sm text-ink">{c.hiring_roles.map((s) => <li key={s}>{s}</li>)}</ul>
            </Card>
          )}
          {c.maps_url && (
            <Card>
              <a href={c.maps_url} target="_blank" rel="noreferrer nofollow" className="inline-flex items-center gap-2 text-sm text-electric hover:underline">
                <MapPin aria-hidden="true" className="h-4 w-4" /> Open office location in Google Maps
              </a>
            </Card>
          )}
          <Card>
            <Link href={`/community?tab=review&company=${c.user_id}`} className="text-sm text-electric hover:underline">Read or write a company review</Link>
          </Card>
          <CompanyInterviews companyId={c.user_id} />
        </aside>
      </div>
    </div>
  );
}

function Photos({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {ids.map((id) => (
        <li key={id}>
          <a href={fileUrl(id)} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo */}
            <img src={fileUrl(id)} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-tile border border-line object-cover" />
          </a>
        </li>
      ))}
    </ul>
  );
}
