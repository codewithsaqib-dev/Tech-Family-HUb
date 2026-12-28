import { ExternalLink, Mail, MapPin, Phone, Building2 } from "lucide-react";
import {
  EXPERIENCE_LEVELS,
  FIELD_LABEL,
  LOOKING_FOR,
  ROLE_LABEL,
} from "@/lib/constants";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { Tag } from "@/components/ui/Tag";
import { StatusBadge } from "@/components/sections/dashboard/StatusBadge";
import type { User } from "@/types";

const LEVEL = Object.fromEntries(
  EXPERIENCE_LEVELS.map((l) => [l.value, l.label]),
);
const LOOKING = Object.fromEntries(LOOKING_FOR.map((l) => [l.value, l.label]));

export function ProfileCard({
  user,
  title = "My profile",
}: {
  user: User;
  title?: string;
}) {
  const p = user.profile;
  const links = [
    { label: "LinkedIn", href: p?.linkedin_url },
    { label: "GitHub", href: p?.github_url },
    { label: "Portfolio", href: p?.portfolio_url },
    { label: "Other", href: p?.other_url },
  ].filter((l): l is { label: string; href: string } => !!l.href);

  return (
    <Card as="section" aria-labelledby="profile-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="profile-title"
            className="text-xs font-semibold uppercase tracking-wide text-muted"
          >
            {title}
          </h2>
          <p className="mt-2 font-heading text-xl font-bold text-white">
            {user.full_name}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Tag>{ROLE_LABEL[user.role]}</Tag>
            {p?.level && <Tag>{LEVEL[p.level]}</Tag>}
            <StatusBadge status={user.status} />
          </div>
        </div>
        <ButtonLink href="/dashboard/profile" variant="outline" size="sm">
          Edit profile
        </ButtonLink>
      </div>

      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
        <div className="flex items-center gap-2.5">
          <dt>
            <Mail aria-label="Email" className="h-4 w-4 text-electric" />
          </dt>
          <dd className="min-w-0 break-words text-ink">{user.email}</dd>
        </div>
        {p?.city && (
          <div className="flex items-center gap-2.5">
            <dt>
              <MapPin aria-label="City" className="h-4 w-4 text-electric" />
            </dt>
            <dd className="text-ink">{p.city}</dd>
          </div>
        )}
        {p?.institution && (
          <div className="flex items-center gap-2.5">
            <dt>
              <Building2
                aria-label="University or company"
                className="h-4 w-4 text-electric"
              />
            </dt>
            <dd className="text-ink">{p.institution}</dd>
          </div>
        )}
        {p?.whatsapp && (
          <div className="flex items-center gap-2.5">
            <dt>
              <Phone aria-label="WhatsApp" className="h-4 w-4 text-electric" />
            </dt>
            <dd className="text-ink">{p.whatsapp}</dd>
          </div>
        )}
      </dl>

      {p && p.fields.length > 0 && (
        <div className="mt-6">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
            Fields
          </h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {p.fields.map((f) => (
              <li key={f}>
                <Tag>{FIELD_LABEL[f]}</Tag>
              </li>
            ))}
          </ul>
        </div>
      )}

      {p && p.looking_for.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
            Looking for
          </h3>
          <p className="mt-2 text-sm text-ink">
            {p.looking_for.map((l) => LOOKING[l]).join(", ")}
          </p>
        </div>
      )}

      {links.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2">
          {links.map((l) => (
            <li key={l.label}>
              <a
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="chip gap-1.5 text-xs"
              >
                {l.label}
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
