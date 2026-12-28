"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, CalendarDays, Clock, Github, Globe, Linkedin, MapPin, ThumbsUp } from "lucide-react";
import { peopleApi } from "@/lib/endpoints/career";
import { errorMessage } from "@/lib/api";
import { ENTRY_TITLES, entrySummary, WORK_STATUS_LABEL } from "@/lib/career";
import { FIELD_LABEL } from "@/lib/constants";
import { useAuth } from "@/hooks/useAuth";
import type { EntryKind, PublicProfile } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Spinner } from "@/components/ui/Spinner";
import { Avatar } from "@/components/sections/career/Avatar";
import { MessageButton } from "@/components/sections/people/MessageButton";
import { FreelanceBlock } from "@/components/sections/freelance/FreelanceBlock";
import { ShareButtons } from "@/components/sections/opportunities/ShareButtons";

const KINDS: EntryKind[] = ["experience", "education", "certificate", "project", "honor"];

/** #55 public profile, #24 freelancer page, #58 endorsements, #59 recommendations. */
export function PublicProfileView({ username }: { username: string }) {
  const { user } = useAuth();
  const [p, setP] = useState<PublicProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recDone, setRecDone] = useState<string | null>(null);

  useEffect(() => {
    peopleApi.get(username).then(setP).catch((e) => setError(errorMessage(e)));
  }, [username, user?.id]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!p) return <Spinner />;

  const endorse = async (skill: string) => {
    const on = !p.my_endorsements.includes(skill);
    try {
      const counts = await peopleApi.endorse(username, skill, on);
      setP({ ...p, endorsements: counts, my_endorsements: on ? [...p.my_endorsements, skill] : p.my_endorsements.filter((s) => s !== skill) });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const links = [
    { href: p.linkedin_url, label: "LinkedIn", Icon: Linkedin },
    { href: p.github_url, label: "GitHub", Icon: Github },
    { href: p.portfolio_url, label: "Portfolio", Icon: Globe },
    { href: p.other_url, label: "Website", Icon: Globe },
    ...p.extra_links.map((l) => ({ href: l.url, label: l.label, Icon: Globe })),
  ].filter((l): l is { href: string; label: string; Icon: typeof Globe } => Boolean(l.href));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <Card>
          <div className="flex flex-wrap items-start gap-5">
            <Avatar id={p.avatar_id} name={p.full_name} size="lg" />
            <div className="min-w-0 flex-1">
              <h1 className="flex flex-wrap items-center gap-2 font-heading text-2xl font-bold text-white">
                {p.full_name}
                {p.verified && <BadgeCheck aria-label="Verified member" className="h-6 w-6 text-sunset" />}
              </h1>
              {p.headline && <p className="mt-1 text-ink">{p.headline}</p>}
              <p className="mt-2 inline-flex items-center gap-1 text-sm text-muted">
                <MapPin aria-hidden="true" className="h-4 w-4" /> {p.city}, {p.country}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.work_status !== "not_looking" && <Badge tone="success">{WORK_STATUS_LABEL[p.work_status]}</Badge>}
                <Badge>{p.role}</Badge>
                {p.badges.map((b) => (
                  <Badge key={b} tone="verified">{b}</Badge>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <MessageButton userId={p.user_id} name={p.full_name} />
              {p.is_me && <Link href="/dashboard/career" className="btn btn-outline btn-sm">Edit my profile</Link>}
            </div>
          </div>
          {p.bio && <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-ink">{p.bio}</p>}
        </Card>

        {p.freelance && (p.freelance.services?.length || p.freelance.rate) && (
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Freelance services</h2>
            {p.freelance.services && p.freelance.services.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-2">
                {p.freelance.services.map((s) => (
                  <li key={s} className="rounded-full border border-line px-3 py-1 text-sm text-white">{s}</li>
                ))}
              </ul>
            )}
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              {p.freelance.rate && (<div><dt className="text-muted">Rate</dt><dd className="text-white">{p.freelance.rate}</dd></div>)}
              {p.freelance.weekly_hours && (<div><dt className="text-muted">Hours per week</dt><dd className="inline-flex items-center gap-1 text-white"><Clock aria-hidden="true" className="h-4 w-4" />{p.freelance.weekly_hours}</dd></div>)}
              {p.freelance.available_from && (<div><dt className="text-muted">Available from</dt><dd className="inline-flex items-center gap-1 text-white"><CalendarDays aria-hidden="true" className="h-4 w-4" />{p.freelance.available_from}</dd></div>)}
              {p.freelance.days && p.freelance.days.length > 0 && (<div><dt className="text-muted">Days</dt><dd className="text-white">{p.freelance.days.map((d) => d.toUpperCase()).join(", ")}</dd></div>)}
            </dl>
            {p.freelance.note && <p className="mt-3 text-sm text-ink">{p.freelance.note}</p>}
          </Card>
        )}

        {KINDS.map((kind) => {
          const items = p.entries.filter((e) => e.kind === kind);
          if (!items.length) return null;
          return (
            <Card key={kind}>
              <h2 className="mb-3 font-heading text-base font-semibold text-white">{ENTRY_TITLES[kind].title}</h2>
              <ul className="divide-y divide-line">
                {items.map((e) => {
                  const s = entrySummary(kind, e.data);
                  const desc = typeof e.data.description === "string" ? e.data.description : "";
                  return (
                    <li key={e.id} className="py-3">
                      <p className="font-medium text-white">{s.title}</p>
                      {s.sub && <p className="text-sm text-ink">{s.sub}</p>}
                      {s.meta && (kind === "project" && s.meta.startsWith("http") ? (
                        <a href={s.meta} target="_blank" rel="noreferrer nofollow" className="text-xs text-electric hover:underline">{s.meta}</a>
                      ) : (<p className="text-xs text-muted">{s.meta}</p>))}
                      {desc && <p className="mt-1 whitespace-pre-line text-sm text-ink">{desc}</p>}
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })}

        <Card>
          <h2 className="mb-3 font-heading text-base font-semibold text-white">Recommendations</h2>
          {p.recommendations.length === 0 && <p className="text-sm text-muted">No recommendations yet.</p>}
          <ul className="space-y-4">
            {p.recommendations.map((r) => (
              <li key={r.id}>
                <p className="whitespace-pre-line text-sm text-ink">&ldquo;{r.body}&rdquo;</p>
                <p className="mt-1 text-xs text-muted">{r.author_name} · {r.relation}</p>
              </li>
            ))}
          </ul>
          {user && !p.is_me && (
            <div className="mt-5 border-t border-line pt-5">
              {recDone ? (
                <Alert tone="success">{recDone}</Alert>
              ) : (
                <>
                  <h3 className="mb-3 text-sm font-semibold text-white">Write a recommendation</h3>
                  <FieldsForm
                    idPrefix="rec"
                    submitLabel="Send recommendation"
                    fields={[
                      { name: "relation", label: "How do you know them?", type: "text", required: true, max: 80, placeholder: "Teacher, colleague, client..." },
                      { name: "body", label: "Recommendation", type: "textarea", required: true, max: 1500 },
                    ]}
                    onSubmit={async (v) => {
                      const r = await peopleApi.recommend(username, String(v.relation), String(v.body));
                      setRecDone(r.message);
                    }}
                  />
                </>
              )}
            </div>
          )}
        </Card>
        <FreelanceBlock userId={p.user_id} />
      </div>

      <aside className="space-y-6">
        {p.skill_levels.length > 0 && (
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Skills</h2>
            <ul className="space-y-2">
              {p.skill_levels.map((s) => {
                const n = p.endorsements[s.name] ?? 0;
                const mine = p.my_endorsements.includes(s.name);
                return (
                  <li key={s.name} className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-white">{s.name}{s.level && <span className="text-xs text-muted"> · {s.level}</span>}</span>
                    {user && !p.is_me ? (
                      <button type="button" onClick={() => endorse(s.name)} aria-pressed={mine}
                        className={mine ? "inline-flex items-center gap-1 text-xs text-electric" : "inline-flex items-center gap-1 text-xs text-muted hover:text-white"}>
                        <ThumbsUp aria-hidden="true" className="h-3.5 w-3.5" /> {n > 0 ? n : ""} {mine ? "Endorsed" : "Endorse"}
                      </button>
                    ) : (
                      n > 0 && <span className="text-xs text-muted">{n} endorsements</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
        {p.languages.length > 0 && (
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Languages</h2>
            <ul className="space-y-1 text-sm">
              {p.languages.map((l) => (<li key={l.name} className="text-white">{l.name} <span className="text-muted">· {l.level}</span></li>))}
            </ul>
          </Card>
        )}
        {(p.fields.length > 0 || p.institution) && (
          <Card>
            {p.institution && (<p className="mb-2 text-sm text-white">{p.institution}</p>)}
            <p className="text-xs text-muted">{p.fields.map((f) => FIELD_LABEL[f]).join(", ")}</p>
          </Card>
        )}
        {links.length > 0 && (
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Links</h2>
            <ul className="space-y-2">
              {links.map(({ href, label, Icon }) => (
                <li key={href}>
                  <a href={href} target="_blank" rel="noreferrer nofollow" className="inline-flex items-center gap-2 text-sm text-electric hover:underline">
                    <Icon aria-hidden="true" className="h-4 w-4" /> {label}
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card>
          <ShareButtons url={`${window.location.origin}/u/${p.username}`} title={`${p.full_name} on Tech Family Hub`} />
        </Card>
      </aside>
    </div>
  );
}
