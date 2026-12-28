"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellOff, BellRing, Briefcase, Trash2 } from "lucide-react";
import { companyApi, jobsApi } from "@/lib/endpoints/jobs";
import { errorMessage } from "@/lib/api";
import type { MyApplication, SavedSearch } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { APP_STATUS_LABEL } from "@/components/sections/company3/ApplicantsView";

const STEPS = ["applied", "test_taken", "shortlisted", "interview", "offer", "selected"];

/** #65 application tracker, #68 saved searches, #57/#74 who you follow. */
export function MyApplications() {
  const [apps, setApps] = useState<MyApplication[] | null>(null);
  const [searches, setSearches] = useState<SavedSearch[]>([]);
  const [following, setFollowing] = useState<Array<{ id: string; name: string; role: string; link: string | null }>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    jobsApi.applications().then(setApps).catch((e) => setError(errorMessage(e)));
    jobsApi.searches().then(setSearches).catch(() => undefined);
    companyApi.following().then(setFollowing).catch(() => undefined);
  }, []);

  return (
    <>
      <DashboardHeader title="My applications" text="Everything you applied for on Tech Family Hub, and where it stands." />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {!apps ? (
        !error && <Spinner />
      ) : apps.length === 0 ? (
        <EmptyState icon={Briefcase} title="No applications yet" text="Apply from a job page and it shows up here." action={<Link href="/opportunities" className="btn btn-primary btn-sm">Browse opportunities</Link>} />
      ) : (
        <ul className="space-y-3">
          {apps.map((a) => {
            const step = STEPS.indexOf(a.status);
            return (
              <li key={a.id}>
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Link href={`/opportunities/${a.opportunity_id}`} className="font-medium text-white hover:underline">{a.title}</Link>
                      <p className="text-sm text-muted">{a.company_name} · applied {new Date(a.created_at).toLocaleDateString("en-GB")}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={a.status === "rejected" || a.status === "withdrawn" ? "danger" : a.status === "selected" || a.status === "offer" ? "success" : "blue"}>
                        {APP_STATUS_LABEL[a.status] ?? a.status}
                      </Badge>
                      {a.test_score !== null && <Badge tone="verified">Test {a.test_score}%</Badge>}
                    </div>
                  </div>
                  {step >= 0 && (
                    <ol className="mt-4 grid grid-cols-6 gap-1" aria-label="Progress">
                      {STEPS.map((s, i) => (
                        <li key={s} className={i <= step ? "h-1.5 rounded-full bg-electric" : "h-1.5 rounded-full bg-white/10"} title={APP_STATUS_LABEL[s]}>
                          <span className="sr-only">{APP_STATUS_LABEL[s]}{i <= step ? " (done)" : ""}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                  {a.interview && (
                    <p className="mt-3 rounded-tile bg-electric/10 p-3 text-sm text-ink">
                      Interview: {new Date(a.interview.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} ·{" "}
                      {a.interview.mode === "online" ? "Online" : "At the office"} · {a.interview.place_or_link}
                      {a.interview.note ? ` · ${a.interview.note}` : ""}
                    </p>
                  )}
                  {a.status !== "withdrawn" && a.status !== "selected" && a.status !== "rejected" && (
                    <div className="mt-3 flex justify-end">
                      <Button size="sm" variant="ghost" onClick={async () => {
                        if (window.confirm("Withdraw this application?")) setApps(await jobsApi.withdraw(a.id));
                      }}>Withdraw</Button>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-heading text-base font-semibold text-white">Saved searches</h2>
          {searches.length === 0 ? (
            <p className="text-sm text-muted">On the Opportunities page, set filters and press &quot;Save this search&quot;.</p>
          ) : (
            <ul className="divide-y divide-line">
              {searches.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <p className="text-sm text-white">{s.name}</p>
                    <p className="text-xs text-muted">{Object.entries(s.query).map(([k, v]) => `${k}: ${String(v)}`).join(" · ")}</p>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" aria-pressed={s.notify} onClick={async () => setSearches(await jobsApi.setSearchNotify(s.id, !s.notify))}
                      aria-label={s.notify ? "Turn alerts off" : "Turn alerts on"}>
                      {s.notify ? <BellRing aria-hidden="true" className="h-4 w-4 text-electric" /> : <BellOff aria-hidden="true" className="h-4 w-4" />}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={async () => setSearches(await jobsApi.deleteSearch(s.id))} aria-label={`Delete ${s.name}`}>
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 font-heading text-base font-semibold text-white">Following</h2>
          {following.length === 0 ? (
            <p className="text-sm text-muted">Follow companies to get notified when they post a job.</p>
          ) : (
            <ul className="space-y-2">
              {following.map((f) => (
                <li key={f.id} className="flex items-center justify-between text-sm">
                  {f.link ? <Link href={f.link} className="text-white hover:underline">{f.name}</Link> : <span className="text-white">{f.name}</span>}
                  <Button size="sm" variant="ghost" onClick={async () => { await companyApi.follow(f.id, false); setFollowing(following.filter((x) => x.id !== f.id)); }}>Unfollow</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
