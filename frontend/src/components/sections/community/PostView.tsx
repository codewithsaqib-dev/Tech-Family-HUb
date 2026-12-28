"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, Flag, ThumbsUp, Trash2 } from "lucide-react";
import { communityApi } from "@/lib/endpoints/community";
import { errorMessage, fileUrl } from "@/lib/api";
import { FIELD_LABEL } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { useAuth } from "@/hooks/useAuth";
import type { FieldKey } from "@/types";
import type { PostFull } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { Avatar } from "@/components/sections/career/Avatar";
import { BOARD } from "@/components/sections/community/kinds";

const REASONS = [
  { value: "spam", label: "Spam" }, { value: "abuse", label: "Abusive" }, { value: "wrong_info", label: "Wrong information" },
  { value: "scam", label: "Scam" }, { value: "other", label: "Other" },
];

export function PostView({ id }: { id: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [p, setP] = useState<PostFull | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reporting, setReporting] = useState<{ target: "post" | "comment"; id: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => communityApi.post(id).then(setP).catch((e) => setError(errorMessage(e))), [id]);
  useEffect(() => { void load(); }, [load, user?.id]);

  if (error && !p) return <Alert tone="error">{error}</Alert>;
  if (!p) return <Spinner />;
  const mine = user?.id === p.author.id;
  const needLogin = () => router.push(`/login?next=/community/post/${id}`);

  const vote = async (target: "post" | "comment", tid: string, on: boolean) => {
    if (!user) return needLogin();
    try { await communityApi.vote(target, tid, on); void load(); } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div className="space-y-6">
      <Link href={`/community?tab=${p.kind}`} className="text-link text-sm">← {BOARD[p.kind].title}</Link>
      <Card>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="blue">{BOARD[p.kind].title}</Badge>
          {p.field && <Badge>{FIELD_LABEL[p.field as FieldKey] ?? p.field}</Badge>}
          {p.status !== "published" && <Badge tone="danger">{p.status}</Badge>}
          {p.extra.rating && <Badge tone="verified">{"★".repeat(p.extra.rating)}</Badge>}
          {p.tags.map((t) => <Badge key={t}>#{t}</Badge>)}
        </div>
        <h1 className="mt-3 font-heading text-2xl font-bold text-white">{p.title}</h1>
        <p className="mt-2 flex items-center gap-2 text-sm text-muted">
          <Avatar id={p.author.avatar_id} name={p.author.full_name} size="sm" />
          {p.author.username ? <Link href={`/u/${p.author.username}`} className="hover:underline">{p.author.full_name}</Link> : p.author.full_name}
          · {new Date(p.created_at).toLocaleDateString("en-GB")}
          {p.company_name && <> · about <strong className="text-white">{p.company_name}</strong>{p.extra.role ? ` (${p.extra.role})` : ""}</>}
        </p>
        {p.image_id && (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded screenshot
          <img src={fileUrl(p.image_id)} alt="" className="mt-4 max-h-[420px] w-full rounded-tile object-contain" />
        )}
        <div className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-ink">{p.body}</div>
        {(p.extra.tech_stack?.length || p.extra.skills_needed?.length) ? (
          <p className="mt-3 text-sm text-muted">{p.kind === "teamup" ? "Skills needed: " : "Tech: "}{(p.extra.skills_needed ?? p.extra.tech_stack ?? []).join(", ")}</p>
        ) : null}
        {p.link_url && <a href={p.link_url} target="_blank" rel="noreferrer nofollow" className="mt-3 inline-flex items-center gap-1 text-sm text-electric hover:underline"><ExternalLink aria-hidden="true" className="h-4 w-4" />{p.link_url}</a>}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <Button size="sm" variant={p.my_vote ? "primary" : "outline"} disabled={mine} onClick={() => vote("post", p.id, !p.my_vote)} aria-pressed={p.my_vote}>
            <ThumbsUp aria-hidden="true" className="h-4 w-4" /> {p.score}
          </Button>
          {p.kind === "teamup" && !mine && p.status === "published" && (
            p.my_request ? <Badge tone="blue">Request {p.my_request}</Badge> : (
              <Button size="sm" onClick={async () => {
                if (!user) return needLogin();
                const msg = window.prompt("A short message for the poster (optional)") ;
                try { setP(await communityApi.join(p.id, msg || null)); } catch (e) { setError(errorMessage(e)); }
              }}>I want to join</Button>
            )
          )}
          {p.kind === "teamup" && mine && (
            <Button size="sm" variant="outline" onClick={async () => { await communityApi.setOpen(p.id, p.status !== "published"); void load(); }}>
              {p.status === "published" ? "Mark team as full" : "Re-open"}
            </Button>
          )}
          {user && !mine && <Button size="sm" variant="ghost" onClick={() => setReporting({ target: "post", id: p.id })}><Flag aria-hidden="true" className="h-4 w-4" /> Report</Button>}
          {mine && <Button size="sm" variant="ghost" onClick={async () => { if (window.confirm("Delete this post?")) { await communityApi.remove(p.id); router.push(`/community?tab=${p.kind}`); } }}><Trash2 aria-hidden="true" className="h-4 w-4" /> Delete</Button>}
        </div>
      </Card>

      {mine && p.kind === "teamup" && p.requests.length > 0 && (
        <Card>
          <h2 className="mb-3 font-heading text-base font-semibold text-white">Join requests</h2>
          <ul className="divide-y divide-line">
            {p.requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <div>
                  <p className="text-white">{r.person.username ? <Link href={`/u/${r.person.username}`} className="hover:underline">{r.person.full_name}</Link> : r.person.full_name}</p>
                  {r.message && <p className="text-sm text-muted">{r.message}</p>}
                </div>
                {r.status === "pending" ? (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={async () => setP(await communityApi.decide(r.id, "accepted"))}>Accept</Button>
                    <Button size="sm" variant="ghost" onClick={async () => setP(await communityApi.decide(r.id, "declined"))}>Decline</Button>
                  </div>
                ) : <Badge tone={r.status === "accepted" ? "success" : "danger"}>{r.status}</Badge>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">After you accept, you can message each other in Messages.</p>
        </Card>
      )}

      <Card>
        <h2 className="mb-4 font-heading text-base font-semibold text-white">{p.kind === "question" ? `${p.comments.length} answers` : `${p.comments.length} replies`}</h2>
        <ul className="space-y-4">
          {p.comments.map((c) => (
            <li key={c.id} className={cn("rounded-tile border p-4", c.accepted ? "border-emerald-500/50 bg-emerald-500/5" : "border-line")}>
              {c.accepted && <p className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-300"><CheckCircle2 aria-hidden="true" className="h-4 w-4" /> Marked correct</p>}
              <p className="whitespace-pre-line text-sm text-ink">{c.body}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                <Avatar id={c.author.avatar_id} name={c.author.full_name} size="sm" />
                <span>{c.author.full_name} · {new Date(c.created_at).toLocaleDateString("en-GB")}</span>
                <Button size="sm" variant={c.my_vote ? "primary" : "ghost"} disabled={user?.id === c.author.id} onClick={() => vote("comment", c.id, !c.my_vote)} aria-pressed={c.my_vote}>
                  <ThumbsUp aria-hidden="true" className="h-3.5 w-3.5" /> {c.score}
                </Button>
                {mine && p.kind === "question" && !c.accepted && <Button size="sm" variant="ghost" onClick={async () => setP(await communityApi.accept(p.id, c.id))}>Mark correct</Button>}
                {user && user.id !== c.author.id && <Button size="sm" variant="ghost" onClick={() => setReporting({ target: "comment", id: c.id })}>Report</Button>}
                {user?.id === c.author.id && <Button size="sm" variant="ghost" onClick={async () => { await communityApi.removeComment(c.id); void load(); }}>Delete</Button>}
              </div>
            </li>
          ))}
        </ul>
        {error && <Alert tone="error" className="mt-4">{error}</Alert>}
        {notice && <Alert tone="success" className="mt-4">{notice}</Alert>}
        <div className="mt-6">
          {user ? (
            p.status === "published" || (p.kind === "feedback") ? (
              <FieldsForm idPrefix="reply" resetOnSuccess submitLabel={p.kind === "question" ? "Post answer" : "Reply"}
                fields={[{ name: "body", label: p.kind === "question" ? "Your answer" : "Your reply", type: "textarea", required: true, max: 5000 }]}
                onSubmit={async (v) => setP(await communityApi.comment(p.id, String(v.body)))} />
            ) : <p className="text-sm text-muted">Replies are closed.</p>
          ) : (
            <Button variant="outline" onClick={needLogin}>Log in to reply</Button>
          )}
        </div>
      </Card>

      <Modal open={reporting !== null} title="Report" onClose={() => setReporting(null)}>
        {reporting && (
          <FieldsForm idPrefix="crp" submitLabel="Send report"
            fields={[{ name: "reason", label: "Reason", type: "select", required: true, options: REASONS }, { name: "details", label: "Details", type: "textarea", max: 1000 }]}
            onSubmit={async (v) => {
              await communityApi.report(reporting.target, reporting.id, String(v.reason), (v.details as string) ?? undefined);
              setReporting(null);
              setNotice("Thank you. Our team will check it.");
            }}
            onCancel={() => setReporting(null)} />
        )}
      </Modal>
    </div>
  );
}
