"use client";

import { useCallback, useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { eventsApi } from "@/lib/endpoints/events";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { EventItem, HackTeamItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Input } from "@/components/ui/Input";

/** #83 hackathon: teams, project submission, judge scores, published results. */
export function HackathonPanel({ event: e }: { event: EventItem }) {
  const { user } = useAuth();
  const [teams, setTeams] = useState<HackTeamItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const load = useCallback(() => eventsApi.teams(e.slug).then(setTeams).catch(() => undefined), [e.slug]);
  useEffect(() => { void load(); }, [load, user?.id]);
  const mine = teams.find((t) => t.join_code);
  const registered = e.me?.status === "registered";
  const run = async (fn: () => Promise<HackTeamItem[]>) => {
    setError(null);
    try { setTeams(await fn()); } catch (x) { setError(errorMessage(x)); }
  };

  return (
    <Card className="space-y-5">
      <h2 className="font-heading text-lg font-semibold text-white">Hackathon</h2>
      {error && <Alert tone="error">{error}</Alert>}
      {registered && !mine && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex gap-2"><Input id="team-name" aria-label="Team name" placeholder="New team name" value={name} onChange={(x) => setName(x.target.value)} /><Button onClick={() => run(() => eventsApi.createTeam(e.slug, name))}>Create</Button></div>
          <div className="flex gap-2"><Input id="team-code" aria-label="Team code" placeholder="Team code" value={code} onChange={(x) => setCode(x.target.value)} /><Button variant="outline" onClick={() => run(() => eventsApi.joinTeam(e.slug, code))}>Join</Button></div>
        </div>
      )}
      {!registered && !e.is_judge && <p className="text-sm text-muted">Register for the event to create or join a team.</p>}
      {mine && (
        <div className="rounded-tile border border-electric/40 p-4">
          <p className="text-white">Your team: <strong>{mine.name}</strong> · code <span className="font-mono">{mine.join_code}</span></p>
          <p className="text-xs text-muted">Share the code with teammates (up to 6 people).</p>
          {mine.leader.id === user?.id && !e.results_published && (
            <div className="mt-4">
              <FieldsForm idPrefix="sub" submitLabel={mine.submitted_at ? "Update submission" : "Submit project"}
                initial={{ project_title: mine.project_title ?? "", project_description: mine.project_description ?? "", repo_url: mine.repo_url ?? "", demo_url: mine.demo_url ?? "" }}
                fields={[
                  { name: "project_title", label: "Project name", type: "text", required: true, max: 150 },
                  { name: "project_description", label: "What does it do?", type: "textarea", required: true, max: 5000 },
                  { name: "repo_url", label: "Code (GitHub)", type: "url", max: 300 },
                  { name: "demo_url", label: "Demo link", type: "url", max: 300 },
                ]}
                onSubmit={async (v) => setTeams(await eventsApi.submit(e.slug, v))} />
            </div>
          )}
        </div>
      )}
      <div>
        <h3 className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-white">{e.results_published && <Trophy aria-hidden="true" className="h-4 w-4 text-sunset" />}{e.results_published ? "Results" : `Teams (${teams.length})`}</h3>
        <ul className="space-y-3">
          {teams.map((t) => (
            <li key={t.id} className="rounded-tile border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-white">{t.rank ? `#${t.rank} ` : ""}{t.name} <span className="text-xs text-muted">· {[t.leader, ...t.members].map((m) => m.full_name).join(", ")}</span></p>
                {t.average !== null && <Badge tone="verified">{t.average}/100</Badge>}
                {t.submitted_at && t.average === null && <Badge tone="success">Submitted</Badge>}
              </div>
              {t.project_title && <p className="mt-1 text-sm text-ink">{t.project_title}{t.repo_url && <> · <a className="text-electric hover:underline" href={t.repo_url} target="_blank" rel="noreferrer">code</a></>}{t.demo_url && <> · <a className="text-electric hover:underline" href={t.demo_url} target="_blank" rel="noreferrer">demo</a></>}</p>}
              {e.is_judge && t.submitted_at && (
                <form className="mt-2 flex items-center gap-2" onSubmit={async (x) => {
                  x.preventDefault();
                  const f = new FormData(x.currentTarget);
                  try { await eventsApi.score(t.id, Number(f.get("score")), String(f.get("comment") ?? "")); void load(); } catch (err) { setError(errorMessage(err)); }
                }}>
                  <Input id={`sc-${t.id}`} name="score" aria-label="Score out of 100" type="number" min={0} max={100} defaultValue={t.my_score ?? ""} className="w-24" required />
                  <Input id={`cm-${t.id}`} name="comment" aria-label="Comment" placeholder="Comment" />
                  <Button type="submit" size="sm">{t.my_score !== null ? "Update" : "Score"}</Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
