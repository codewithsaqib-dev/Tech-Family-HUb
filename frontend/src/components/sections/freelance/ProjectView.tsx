"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, MapPin } from "lucide-react";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { errorMessage } from "@/lib/api";
import { FIELDS, FIELD_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { useAuth } from "@/hooks/useAuth";
import type { FieldKey } from "@/types";
import type { ClientProjectItem, ProposalItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Spinner } from "@/components/ui/Spinner";
import { Avatar } from "@/components/sections/career/Avatar";
import { MessageButton } from "@/components/sections/people/MessageButton";
import { PROJECT_STATUS, WORKER_ROLES, budgetText, money } from "@/components/sections/freelance/format";
import { ReviewButton } from "@/components/sections/freelance/ReviewButton";
import { Stars } from "@/components/sections/freelance/Stars";

const PROPOSAL_FIELDS = [
  { name: "price", label: "Your price (Rs)", type: "number" as const, required: true, min: 1, max: 100000000 },
  { name: "days", label: "Days to finish", type: "number" as const, required: true, min: 1, max: 365 },
  { name: "message", label: "Why you are a good fit (past work, how you will do it)", type: "textarea" as const, required: true, max: 4000, rows: 6 },
];

/** #95 #96 project page: details, send a proposal, or (for the client) choose a freelancer. */
export function ProjectView({ id }: { id: string }) {
  const { user } = useAuth();
  const [p, setP] = useState<ClientProjectItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [props, setProps] = useState<ProposalItem[] | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const x = await freelanceApi.project(id);
      setP(x);
      if (x.is_owner) setProps(await freelanceApi.proposals(id));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);
  useEffect(() => { void load(); }, [load, user?.id]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!p) return <Spinner />;
  const st = PROJECT_STATUS[p.status];
  const act = async (action: "close" | "cancel" | "complete" | "reopen") => {
    if (action !== "complete" && !window.confirm("Are you sure?")) return;
    setP(await freelanceApi.projectAction(p.id, action));
  };
  const hiredProp = props?.find((x) => x.status === "accepted");

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Card>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={st.tone}>{st.label}</Badge>
            {p.field && <Badge>{FIELD_LABEL[p.field as FieldKey] ?? p.field}</Badge>}
            {p.remote ? <Badge tone="success">Remote</Badge> : p.city && <Badge><MapPin aria-hidden="true" className="mr-1 inline h-3 w-3" />{p.city}</Badge>}
          </div>
          <h1 className="mt-3 font-heading text-2xl font-bold text-white">{p.title}</h1>
          <p className="mt-2 text-lg font-semibold text-electric">{budgetText(p.budget_min, p.budget_max)}</p>
          {p.deadline && <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted"><CalendarClock aria-hidden="true" className="h-4 w-4" />Needed by {formatDate(p.deadline)}</p>}
          <div className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-ink">{p.description}</div>
          {p.skills.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{p.skills.map((s) => <Badge key={s}>{s}</Badge>)}</div>}
        </Card>

        {p.is_owner && p.status === "rejected" && p.reject_reason && <Alert tone="error">Our team asked for changes: {p.reject_reason}</Alert>}
        {p.is_owner && editing && (
          <Card>
            <h2 className="mb-3 font-heading text-lg font-semibold text-white">Edit project</h2>
            <ProjectForm initial={p} onSaved={(x) => { setP(x); setEditing(false); }} onCancel={() => setEditing(false)} />
          </Card>
        )}

        {p.is_owner && props && (
          <section aria-labelledby="props-h">
            <h2 id="props-h" className="mb-3 font-heading text-lg font-semibold text-white">Proposals ({props.length})</h2>
            {props.length === 0 ? <p className="text-sm text-muted">{p.status === "pending" ? "Proposals start after our team approves your project." : "No proposals yet."}</p> : (
              <ul className="space-y-3">
                {props.map((r) => (
                  <li key={r.id}>
                    <Card>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Avatar id={r.freelancer.avatar_id} name={r.freelancer.full_name} />
                          <div>
                            <p className="text-white">{r.freelancer.username ? <Link href={`/u/${r.freelancer.username}`} className="hover:underline">{r.freelancer.full_name}</Link> : r.freelancer.full_name}</p>
                            <Stars rating={r.rating} count={r.reviews} />
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-white">{money(r.price)}</p>
                          <p className="text-xs text-muted">{r.days} day{r.days === 1 ? "" : "s"}</p>
                        </div>
                      </div>
                      <p className="mt-3 whitespace-pre-line text-sm text-ink">{r.message}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {r.status !== "sent" && <Badge tone={r.status === "accepted" ? "success" : r.status === "declined" ? "danger" : "blue"}>{r.status}</Badge>}
                        <MessageButton userId={r.freelancer.id} name={r.freelancer.full_name} label="Message" anyone />
                        {p.status === "open" && (r.status === "sent" || r.status === "shortlisted") && (
                          <>
                            {r.status === "sent" && <Button size="sm" variant="ghost" onClick={async () => { await freelanceApi.decide(r.id, "shortlist"); void load(); }}>Shortlist</Button>}
                            <Button size="sm" onClick={async () => { if (window.confirm(`Hire ${r.freelancer.full_name} for ${money(r.price)}? Other proposals will be closed.`)) { await freelanceApi.decide(r.id, "accept"); void load(); } }}>Hire</Button>
                            <Button size="sm" variant="ghost" onClick={async () => { await freelanceApi.decide(r.id, "decline"); void load(); }}>Decline</Button>
                          </>
                        )}
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <aside className="space-y-4">
        <Card>
          <p className="text-xs text-muted">Posted by</p>
          <div className="mt-2 flex items-center gap-3">
            <Avatar id={p.client.avatar_id} name={p.client.full_name} />
            <div>
              <p className="text-white">{p.client.username ? <Link href={`/u/${p.client.username}`} className="hover:underline">{p.client.full_name}</Link> : p.client.full_name}</p>
              <p className="text-xs text-muted">{formatDate(p.created_at)} · {p.proposals} proposal{p.proposals === 1 ? "" : "s"}</p>
            </div>
          </div>
          {p.hired && <p className="mt-3 text-sm text-ink">Hired: <span className="text-white">{p.hired.full_name}</span></p>}
        </Card>

        {p.is_owner ? (
          <Card className="space-y-2">
            <h2 className="font-semibold text-white">Manage</h2>
            {["pending", "open", "rejected"].includes(p.status) && <Button size="sm" variant="outline" className="w-full" onClick={() => setEditing(true)}>Edit</Button>}
            {["pending", "open", "rejected"].includes(p.status) && <Button size="sm" variant="ghost" className="w-full" onClick={() => act("close")}>Close project</Button>}
            {p.status === "closed" && <Button size="sm" variant="outline" className="w-full" onClick={() => act("reopen")}>Open again</Button>}
            {p.status === "in_progress" && <Button size="sm" className="w-full" onClick={() => act("complete")}>Mark as completed</Button>}
            {p.status === "in_progress" && <Button size="sm" variant="ghost" className="w-full" onClick={() => act("cancel")}>Cancel project</Button>}
            {p.status === "completed" && p.hired && !p.reviewed_by_me && <ReviewButton target={{ project_id: p.id }} name={p.hired.full_name} onDone={load} />}
            {hiredProp && p.status === "in_progress" && <p className="text-xs text-muted">Agreed: {money(hiredProp.price)} in {hiredProp.days} days.</p>}
          </Card>
        ) : (
          <ProposalBox p={p} onChange={load} />
        )}
      </aside>
    </div>
  );
}

function ProposalBox({ p, onChange }: { p: ClientProjectItem; onChange: () => void }) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const mine = p.my_proposal;
  if (!user) return <Card><p className="text-sm text-ink">Log in as a student, professional or freelancer to send a proposal.</p><ButtonLink href={`/login?next=/freelance/projects/${p.id}`} size="sm" className="mt-3">Log in</ButtonLink></Card>;
  if (mine && !editing) {
    return (
      <Card className="space-y-2">
        <h2 className="font-semibold text-white">Your proposal</h2>
        <p className="text-sm text-ink">{money(mine.price)} · {mine.days} days</p>
        <Badge tone={mine.status === "accepted" ? "success" : mine.status === "declined" || mine.status === "withdrawn" ? "danger" : "blue"}>{mine.status}</Badge>
        {mine.status === "accepted" && <MessageButton userId={p.client.id} name={p.client.full_name} label="Message the client" anyone />}
        {(mine.status === "sent" || mine.status === "shortlisted") && p.status === "open" && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button>
            <Button size="sm" variant="ghost" onClick={async () => { if (window.confirm("Withdraw your proposal?")) { await freelanceApi.withdraw(mine.id); onChange(); } }}>Withdraw</Button>
          </div>
        )}
        {p.status === "completed" && mine.status === "accepted" && !p.reviewed_by_me && <ReviewButton target={{ project_id: p.id }} name={p.client.full_name} onDone={onChange} />}
      </Card>
    );
  }
  if (p.status !== "open") return <Card><p className="text-sm text-muted">This project is not taking proposals.</p></Card>;
  if (!WORKER_ROLES.includes(user.role)) return <Card><p className="text-sm text-muted">Proposals are sent by students, professionals and freelancers.</p></Card>;
  return (
    <Card>
      <h2 className="mb-3 font-semibold text-white">{mine ? "Edit your proposal" : "Send a proposal"}</h2>
      <FieldsForm idPrefix="prop" fields={PROPOSAL_FIELDS} initial={mine ? (mine as unknown as Record<string, unknown>) : { price: String(p.budget_max) }} submitLabel={mine ? "Save" : "Send proposal"}
        onCancel={mine ? () => setEditing(false) : undefined}
        onSubmit={async (v) => {
          const body = { price: Number(v.price), days: Number(v.days), message: v.message };
          if (mine) await freelanceApi.editProposal(mine.id, body);
          else await freelanceApi.propose(p.id, body);
          setEditing(false);
          onChange();
        }} />
      <p className="mt-3 text-xs text-muted">Never pay a client to get work. Report anything suspicious.</p>
    </Card>
  );
}

export const PROJECT_FIELDS = [
  { name: "title", label: "Project title", type: "text" as const, required: true, min: 5, max: 150, span: 2 as const },
  { name: "description", label: "What do you need? (features, pages, examples you like)", type: "textarea" as const, required: true, min: 30, max: 8000, rows: 7 },
  { name: "field", label: "Field", type: "select" as const, options: [] as Array<{ value: string; label: string }> },
  { name: "skills", label: "Skills needed", type: "tags" as const, maxItems: 12 },
  { name: "budget_min", label: "Budget from (Rs)", type: "number" as const, required: true, min: 0, max: 100000000 },
  { name: "budget_max", label: "Budget up to (Rs)", type: "number" as const, required: true, min: 1, max: 100000000 },
  { name: "deadline", label: "Needed by (optional)", type: "date" as const },
  { name: "remote", label: "Can be done remotely", type: "checkbox" as const },
  { name: "city", label: "City (if not remote)", type: "text" as const, max: 80 },
];

export function ProjectForm({ initial, onSaved, onCancel }: { initial?: ClientProjectItem; onSaved: (p: ClientProjectItem) => void; onCancel?: () => void }) {
  const fields = PROJECT_FIELDS.map((f) => (f.name === "field" ? { ...f, options: [...FIELDS] } : f));
  return (
    <FieldsForm idPrefix="proj" fields={fields} submitLabel={initial ? "Save and send for review" : "Send for review"} onCancel={onCancel}
      initial={(initial as unknown as Record<string, unknown>) ?? { remote: true }}
      onSubmit={async (v) => {
        const body = { ...v, budget_min: Number(v.budget_min) || 0, budget_max: Number(v.budget_max) || 0 };
        onSaved(initial ? await freelanceApi.updateProject(initial.id, body) : await freelanceApi.createProject(body));
      }} />
  );
}
