"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessagesSquare, Plus } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { featuresApi } from "@/lib/endpoints/fixlist2";
import { formatDate } from "@/lib/format";
import { useAuth } from "@/hooks/useAuth";
import { useDebounce } from "@/hooks/useDebounce";
import { MEMBER_ROLES } from "@/lib/constants";
import type { InterviewPayload, InterviewStory } from "@/types/fixlist2";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { Textarea } from "@/components/ui/Textarea";

export const RESULT_LABEL: Record<string, string> = {
  offer: "Got an offer",
  no_offer: "No offer",
  waiting: "Still waiting",
  declined: "Offer declined",
};
const DIFFICULTY: Record<string, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

/** One interview story. */
export function InterviewCard({ s, moderator }: { s: InterviewStory; moderator?: boolean }) {
  return (
    <Card as="article" aria-labelledby={`iv-${s.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`iv-${s.id}`} className="font-heading text-base font-semibold text-white">
          {s.role} at{" "}
          {s.company_slug ? <Link href={`/companies/${s.company_slug}`} className="text-electric hover:underline">{s.company_name}</Link> : s.company_name}
        </h3>
        <Badge tone={s.result === "offer" ? "success" : s.result === "no_offer" ? "danger" : "blue"}>{RESULT_LABEL[s.result]}</Badge>
        {s.status !== "published" && <Badge tone={s.status === "rejected" ? "danger" : "verified"}>{s.status === "pending" ? "Waiting for a moderator" : "Not published"}</Badge>}
      </div>
      <p className="mt-1 text-xs text-muted">
        {[s.city, `${s.rounds} round${s.rounds === 1 ? "" : "s"}`, `${DIFFICULTY[s.difficulty]} difficulty`, s.duration ? `took ${s.duration}` : null,
          s.interview_month ? new Date(s.interview_month).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : null]
          .filter(Boolean).join(" · ")}
      </p>
      <h4 className="mt-4 text-sm font-semibold text-white">What they asked</h4>
      <p className="mt-1 whitespace-pre-line text-sm text-ink">{s.questions}</p>
      <h4 className="mt-3 text-sm font-semibold text-white">How it went</h4>
      <p className="mt-1 whitespace-pre-line text-sm text-ink">{s.experience}</p>
      <p className="mt-4 text-xs text-muted">
        {s.author ? `By ${s.author.full_name}` : "Shared without a name"}
        {moderator && s.anonymous && " (wants to stay anonymous)"} · {formatDate(s.created_at)}
      </p>
      {s.reject_reason && <p className="mt-2 text-xs text-danger">Not published: {s.reject_reason}</p>}
    </Card>
  );
}

function ShareForm({ onDone }: { onDone: () => void }) {
  const [v, setV] = useState({
    company_name: "", role: "", city: "", rounds: "2", questions: "", experience: "", duration: "", difficulty: "medium",
    result: "", interview_month: "", anonymous: true, agree: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setV({ ...v, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!v.agree) return setError("Please confirm the rules below.");
    if (!v.result) return setError("Choose the result.");
    setBusy(true);
    try {
      const payload: InterviewPayload = {
        company_name: v.company_name, role: v.role, city: v.city || null, rounds: Number(v.rounds) || 1,
        questions: v.questions, experience: v.experience, duration: v.duration || null,
        difficulty: v.difficulty as InterviewPayload["difficulty"], result: v.result as InterviewPayload["result"],
        interview_month: v.interview_month ? `${v.interview_month}-01` : null, anonymous: v.anonymous, agree: true,
      };
      await featuresApi.addInterview(payload);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card as="section" aria-labelledby="iv-form-title">
      <h2 id="iv-form-title" className="font-heading text-lg font-semibold text-white">Share your interview experience</h2>
      <p className="mt-1 text-sm text-muted">A moderator checks it before it appears. No insults, and no names or private details of interviewers.</p>
      <form noValidate onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <FormField id="iv-company" label="Company" required><Input id="iv-company" value={v.company_name} onChange={set("company_name")} maxLength={120} /></FormField>
        <FormField id="iv-role" label="Role" required><Input id="iv-role" value={v.role} onChange={set("role")} maxLength={120} placeholder="e.g. Junior React Developer" /></FormField>
        <FormField id="iv-city" label="City"><Input id="iv-city" value={v.city} onChange={set("city")} maxLength={80} /></FormField>
        <FormField id="iv-month" label="When (month)"><Input id="iv-month" type="month" value={v.interview_month} onChange={set("interview_month")} /></FormField>
        <FormField id="iv-rounds" label="Rounds" required><Input id="iv-rounds" type="number" min={1} max={15} value={v.rounds} onChange={set("rounds")} /></FormField>
        <FormField id="iv-duration" label="How long it took" hint="e.g. 2 weeks"><Input id="iv-duration" value={v.duration} onChange={set("duration")} maxLength={60} /></FormField>
        <FormField id="iv-difficulty" label="Difficulty">
          <Select id="iv-difficulty" value={v.difficulty} onChange={set("difficulty")} options={Object.entries(DIFFICULTY).map(([value, label]) => ({ value, label }))} />
        </FormField>
        <FormField id="iv-result" label="Result" required>
          <Select id="iv-result" value={v.result} onChange={set("result")} placeholder="Choose" options={Object.entries(RESULT_LABEL).map(([value, label]) => ({ value, label }))} />
        </FormField>
        <FormField id="iv-questions" label="What was asked" required className="sm:col-span-2" hint="Technical questions, tasks, the test...">
          <Textarea id="iv-questions" rows={4} value={v.questions} onChange={set("questions")} maxLength={4000} />
        </FormField>
        <FormField id="iv-experience" label="How it went" required className="sm:col-span-2" hint="The process, the people (no names), tips for others">
          <Textarea id="iv-experience" rows={4} value={v.experience} onChange={set("experience")} maxLength={4000} />
        </FormField>
        <div className="space-y-1 sm:col-span-2">
          <Checkbox id="iv-anon" label="Post without my name" checked={v.anonymous} onChange={set("anonymous")} />
          <Checkbox id="iv-agree" label="No insults, and no names or private details about the interviewers" checked={v.agree} onChange={set("agree")} />
        </div>
        {error && <Alert tone="error" className="sm:col-span-2">{error}</Alert>}
        <div className="sm:col-span-2"><Button type="submit" loading={busy}>Send for checking</Button></div>
      </form>
    </Card>
  );
}

/** Fix List 2 #23: members write what happened in an interview; others read it to prepare. */
export function InterviewsHub({ companyId }: { companyId?: string }) {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [result, setResult] = useState("");
  const dq = useDebounce(q, 300);
  const [items, setItems] = useState<InterviewStory[] | null>(null);
  const [mine, setMine] = useState<InterviewStory[] | null>(null);
  const [sharing, setSharing] = useState(false);
  const [sent, setSent] = useState(false);
  const isMember = Boolean(user && MEMBER_ROLES.includes(user.role));

  const load = useCallback(() => {
    setItems(null);
    featuresApi.interviews({ q: dq || undefined, result: result || undefined, company: companyId }).then(setItems).catch(() => setItems([]));
    if (isMember) featuresApi.myInterviews().then(setMine).catch(() => setMine([]));
  }, [dq, result, companyId, isMember]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid flex-1 gap-3 sm:max-w-xl sm:grid-cols-2">
          <Input id="iv-q" aria-label="Search company or role" placeholder="Search company or role" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select id="iv-filter" aria-label="Result" value={result} onChange={(e) => setResult(e.target.value)} placeholder="Any result"
            options={Object.entries(RESULT_LABEL).map(([value, label]) => ({ value, label }))} />
        </div>
        {isMember ? (
          <Button onClick={() => { setSharing((s) => !s); setSent(false); }}><Plus aria-hidden="true" className="h-4 w-4" /> Share yours</Button>
        ) : !user ? (
          <Link href="/login?next=/interviews" className="btn btn-outline btn-sm">Log in to share yours</Link>
        ) : null}
      </div>
      {sent && <Alert tone="success">Thank you! A moderator will check it soon. You can see it under &quot;Your stories&quot;.</Alert>}
      {sharing && <ShareForm onDone={() => { setSharing(false); setSent(true); load(); }} />}
      {mine && mine.length > 0 && (
        <details className="rounded-card border border-line p-4">
          <summary className="cursor-pointer text-sm font-semibold text-white">Your stories ({mine.length})</summary>
          <ul className="mt-4 space-y-4">{mine.map((s) => <li key={s.id}><InterviewCard s={s} /></li>)}</ul>
        </details>
      )}
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState icon={MessagesSquare} title="No interview experiences yet" text="Be the first to share how an interview went." />
      ) : (
        <ul className="space-y-4">{items.map((s) => <li key={s.id}><InterviewCard s={s} /></li>)}</ul>
      )}
    </div>
  );
}
