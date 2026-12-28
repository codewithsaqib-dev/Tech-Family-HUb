"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { communityApi } from "@/lib/endpoints/community";
import { errorMessage } from "@/lib/api";
import type { AmbassadorItem, AmbassadorTaskItem, ContentReportItem, MentorItem, PollItem, PostItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Accordion } from "@/components/ui/Accordion";
import { adminExtraApi } from "@/lib/endpoints/fixlist2";
import type { InterviewStory } from "@/types/fixlist2";
import { InterviewCard } from "@/components/sections/fixlist2/Interviews";
import { GroupsList } from "@/components/sections/community/GroupsList";
import { BOARD } from "@/components/sections/community/kinds";

const TABS = [["queue", "Waiting approval"], ["interviews", "Interview experiences"], ["reports", "Reports"], ["feedback", "Feedback box"], ["polls", "Polls"], ["ambassadors", "Ambassadors"], ["mentors", "Mentors"], ["groups", "Groups"]] as const;
type Tab = (typeof TABS)[number][0];

/** Community moderation for admins with the Community permission. */
export function AdminCommunity() {
  const params = useSearchParams();
  const raw = params.get("tab");
  const linked: Tab | null = TABS.some(([k]) => k === raw) ? (raw as Tab) : null;
  return (
    <>
      <DashboardHeader title="Community" text="Approve posts and interview stories, handle reports, run polls, and manage ambassadors, mentors and groups." />
      {/* Fix List 2 #19: open-and-close sections instead of a row of tabs. */}
      <Accordion
        storageKey="admin-community"
        openKey={linked}
        defaultOpen={["queue"]}
        items={TABS.map(([k, l]) => ({
          key: k,
          title: l,
          content: () =>
            k === "queue" ? <Queue />
            : k === "interviews" ? <InterviewQueue />
            : k === "reports" ? <Reports />
            : k === "feedback" ? <Feedback />
            : k === "polls" ? <Polls />
            : k === "ambassadors" ? <Ambassadors />
            : k === "mentors" ? <Mentors />
            : <GroupsList />,
        }))}
      />
    </>
  );
}

/** Fix List 2 #23: interview experiences wait here until a moderator publishes them. */
function InterviewQueue() {
  const [items, setItems] = useState<InterviewStory[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () => adminExtraApi.interviews("pending").then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, []);
  if (!items) return <Spinner />;
  if (!items.length) return <p className="text-sm text-muted">No interview experiences waiting.</p>;
  const act = async (id: string, action: "publish" | "reject") => {
    let reason: string | undefined;
    if (action === "reject") {
      reason = window.prompt("Why? The member sees this (e.g. 'Names an interviewer')") ?? undefined;
      if (!reason || reason.trim().length < 5) return;
    }
    setErr(null);
    try {
      await adminExtraApi.moderateInterview(id, action, reason);
      await load();
    } catch (e) {
      setErr(errorMessage(e));
    }
  };
  return (
    <div className="space-y-4">
      {err && <Alert tone="error">{err}</Alert>}
      <ul className="space-y-4">
        {items.map((s) => (
          <li key={s.id} className="space-y-2">
            <InterviewCard s={s} moderator />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => void act(s.id, "publish")}>Publish</Button>
              <Button size="sm" variant="danger" onClick={() => void act(s.id, "reject")}>Reject</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Queue() {
  const [items, setItems] = useState<PostItem[] | null>(null);
  useEffect(() => { communityApi.queue().then(setItems).catch(() => setItems([])); }, []);
  if (!items) return <Spinner />;
  if (!items.length) return <p className="text-sm text-muted">Nothing waiting.</p>;
  return (
    <ul className="space-y-4">
      {items.map((p) => (
        <li key={p.id}>
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge tone="blue">{BOARD[p.kind].title}</Badge>
                <p className="mt-2 font-medium text-white">{p.title}</p>
                <p className="text-xs text-muted">by {p.author.full_name}{p.company_name ? ` · about ${p.company_name} (${p.extra.rating}★)` : ""}</p>
                <p className="mt-2 whitespace-pre-line text-sm text-ink">{p.body}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={async () => { await communityApi.moderate(p.id, "published"); setItems(items.filter((x) => x.id !== p.id)); }}>Approve</Button>
                <Button size="sm" variant="danger" onClick={async () => { await communityApi.moderate(p.id, "hidden"); setItems(items.filter((x) => x.id !== p.id)); }}>Reject</Button>
              </div>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function Reports() {
  const [items, setItems] = useState<ContentReportItem[] | null>(null);
  useEffect(() => { communityApi.reports().then(setItems).catch(() => setItems([])); }, []);
  if (!items) return <Spinner />;
  if (!items.length) return <p className="text-sm text-muted">No open reports.</p>;
  const act = async (r: ContentReportItem, status: "dismissed" | "action_taken", hide: boolean) => {
    await communityApi.actReport(r.id, status, hide);
    setItems(items.filter((x) => x.target_id !== r.target_id));
  };
  return (
    <ul className="space-y-3">
      {items.map((r) => (
        <li key={r.id}>
          <Card>
            <p className="text-sm text-white">{r.reason} · {r.target_kind} · by {r.reporter.full_name}</p>
            {r.details && <p className="text-xs text-muted">{r.details}</p>}
            <p className="mt-2 rounded-tile bg-black/30 p-2 text-sm text-ink">{r.preview}</p>
            <div className="mt-3 flex gap-2">
              {r.link && <Link href={r.link} className="btn btn-ghost btn-sm">Open</Link>}
              <Button size="sm" variant="danger" onClick={() => act(r, "action_taken", true)}>Hide it</Button>
              <Button size="sm" variant="ghost" onClick={() => act(r, "dismissed", false)}>Dismiss</Button>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function Feedback() {
  const [items, setItems] = useState<PostItem[] | null>(null);
  useEffect(() => { communityApi.posts({ kind: "feedback", limit: 50 }).then(setItems).catch(() => setItems([])); }, []);
  if (!items) return <Spinner />;
  if (!items.length) return <p className="text-sm text-muted">No feedback yet.</p>;
  return (
    <ul className="space-y-3">
      {items.map((p) => (
        <li key={p.id}>
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-white">{p.title}</p>
                <p className="text-xs text-muted">{p.author.full_name} · {new Date(p.created_at).toLocaleDateString("en-GB")}</p>
                <p className="mt-2 whitespace-pre-line text-sm text-ink">{p.body}</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Badge tone={p.status === "closed" ? "success" : "blue"}>{p.status === "closed" ? "Handled" : "New"}</Badge>
                <Link href={`/community/post/${p.id}`} className="text-xs text-electric hover:underline">Reply</Link>
                {p.status !== "closed" && <Button size="sm" variant="ghost" onClick={async () => { await communityApi.moderate(p.id, "closed"); setItems(items.map((x) => (x.id === p.id ? { ...x, status: "closed" } : x))); }}>Mark handled</Button>}
              </div>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function Polls() {
  const [items, setItems] = useState<PollItem[] | null>(null);
  const load = () => communityApi.polls(false).then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, []);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card>
        {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">No polls yet.</p> : (
          <ul className="divide-y divide-line">
            {items.map((p) => (
              <li key={p.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-white">{p.question}</p>
                  {p.is_active ? <Button size="sm" variant="ghost" onClick={async () => { await communityApi.closePoll(p.id); void load(); }}>Close</Button> : <Badge>Closed</Badge>}
                </div>
                <p className="text-xs text-muted">{p.options.map((o, i) => `${o}: ${p.counts[i]}`).join(" · ")} · {p.total} votes</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <h2 className="mb-3 font-heading text-base font-semibold text-white">New poll</h2>
        <FieldsForm idPrefix="poll" resetOnSuccess submitLabel="Create poll"
          fields={[
            { name: "question", label: "Question", type: "text", required: true, max: 200 },
            { name: "options", label: "Options", type: "tags", required: true, maxItems: 6, hint: "2-6 options, separated by commas" },
            { name: "closes_at", label: "Closes at (optional)", type: "datetime-local" },
          ]}
          onSubmit={async (v) => { await communityApi.createPoll({ question: String(v.question), options: v.options as string[], closes_at: (v.closes_at as string) ?? null }); void load(); }} />
      </Card>
    </div>
  );
}

function Ambassadors() {
  const [items, setItems] = useState<AmbassadorItem[] | null>(null);
  const [tasks, setTasks] = useState<AmbassadorTaskItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    communityApi.adminAmbassadors().then(setItems).catch((e) => setError(errorMessage(e)));
    communityApi.tasks().then(setTasks).catch(() => undefined);
  }, []);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card>
        {error && <Alert tone="error">{error}</Alert>}
        {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">No applications.</p> : (
          <ul className="divide-y divide-line">
            {items.map((a) => (
              <li key={a.person.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-white">{a.person.full_name} <span className="text-xs text-muted">· {a.university} · {a.referrals} invited</span></p>
                  <div className="flex items-center gap-2">
                    <Badge tone={a.status === "active" ? "success" : a.status === "removed" ? "danger" : "blue"}>{a.status}</Badge>
                    {a.status !== "active" && <Button size="sm" onClick={async () => setItems(await communityApi.setAmbassador(a.person.id, "active"))}>Approve</Button>}
                    {a.status !== "removed" && <Button size="sm" variant="ghost" onClick={async () => setItems(await communityApi.setAmbassador(a.person.id, "removed"))}>Remove</Button>}
                  </div>
                </div>
                {a.motivation && <p className="mt-1 text-sm text-ink">{a.motivation}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <h2 className="mb-3 font-heading text-base font-semibold text-white">Ambassador tasks</h2>
        <ul className="mb-4 space-y-2 text-sm">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-2">
              <span className="text-ink">{t.title} <span className="text-xs text-muted">({t.done_count} done)</span></span>
              <Button size="sm" variant="ghost" onClick={async () => setTasks(await communityApi.deleteTask(t.id))}>Delete</Button>
            </li>
          ))}
        </ul>
        <FieldsForm idPrefix="task" resetOnSuccess submitLabel="Add task"
          fields={[{ name: "title", label: "Task", type: "text", required: true, max: 200 }, { name: "details", label: "Details", type: "textarea", max: 2000 }, { name: "due_date", label: "Due date", type: "date" }]}
          onSubmit={async (v) => setTasks(await communityApi.addTask(v))} />
      </Card>
    </div>
  );
}

function Mentors() {
  const [status, setStatus] = useState("pending");
  const [items, setItems] = useState<MentorItem[] | null>(null);
  useEffect(() => { communityApi.adminMentors(status).then(setItems).catch(() => setItems([])); }, [status]);
  return (
    <>
      <div className="mb-4 flex gap-2">{["pending", "approved", "removed"].map((s) => <Button key={s} size="sm" variant={status === s ? "primary" : "ghost"} onClick={() => setStatus(s)}>{s}</Button>)}</div>
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">Nobody here.</p> : (
        <ul className="space-y-3">
          {items.map((m) => (
            <li key={m.person.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-white">{m.person.full_name}</p>
                    <p className="text-xs text-muted">{m.fields.join(", ")} · {m.availability}</p>
                    <p className="mt-2 text-sm text-ink">{m.experience}</p>
                  </div>
                  <div className="flex gap-2">
                    {m.status !== "approved" && <Button size="sm" onClick={async () => { await communityApi.setMentor(m.person.id, "approved"); setItems(items.filter((x) => x.person.id !== m.person.id)); }}>Approve</Button>}
                    {m.status !== "removed" && <Button size="sm" variant="ghost" onClick={async () => { await communityApi.setMentor(m.person.id, "removed"); setItems(items.filter((x) => x.person.id !== m.person.id)); }}>Remove</Button>}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
