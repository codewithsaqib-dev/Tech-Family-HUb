"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileText, NotebookPen, Star } from "lucide-react";
import { companyApi } from "@/lib/endpoints/jobs";
import { errorMessage, fileUrl } from "@/lib/api";
import type { Applicant, CandidateNote } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Avatar } from "@/components/sections/career/Avatar";

export const APP_STATUS_LABEL: Record<string, string> = {
  applied: "Applied", test_taken: "Took test", shortlisted: "Shortlisted", interview: "Interview",
  offer: "Offer", selected: "Selected", rejected: "Rejected", withdrawn: "Withdrawn",
};
const NEXT = [
  { value: "shortlisted", label: "Shortlist" },
  { value: "interview", label: "Invite to interview" },
  { value: "offer", label: "Make an offer" },
  { value: "selected", label: "Selected" },
  { value: "rejected", label: "Reject" },
];

/** #65 applicants for one job: test score, CV, status, interview invite (#43), shortlist (#102), notes (#103). */
export function ApplicantsView({ opportunityId }: { opportunityId: string }) {
  const [items, setItems] = useState<Applicant[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inviting, setInviting] = useState<Applicant | null>(null);
  const [notesFor, setNotesFor] = useState<Applicant | null>(null);
  const [notes, setNotes] = useState<CandidateNote[]>([]);

  const load = useCallback(() => companyApi.applicants(opportunityId).then(setItems).catch((e) => setError(errorMessage(e))), [opportunityId]);
  useEffect(() => { void load(); }, [load]);

  const setStatus = async (a: Applicant, status: string) => {
    if (status === "interview") return setInviting(a);
    if (status === "rejected" && !window.confirm(`Reject ${a.person.full_name}? They will be told.`)) return;
    try { setItems(await companyApi.setApplicant(a.id, status)); } catch (e) { setError(errorMessage(e)); }
  };

  const openNotes = async (a: Applicant) => {
    setNotesFor(a);
    setNotes(await companyApi.notes(a.person.id).catch(() => []));
  };

  return (
    <>
      <DashboardHeader title="Applicants" text="People who applied on Tech Family Hub. Test scores come first." action={<Link href="/dashboard/company" className="btn btn-outline btn-sm">Back to my posts</Link>} />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {!items ? (
        !error && <Spinner />
      ) : items.length === 0 ? (
        <EmptyState icon={FileText} title="No applicants yet" text="Applicants appear here when members click Apply on the job page." />
      ) : (
        <ul className="space-y-4">
          {items.map((a) => (
            <li key={a.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar id={a.person.avatar_id} name={a.person.full_name} />
                    <div className="min-w-0">
                      <p className="font-medium text-white">
                        {a.person.username ? <Link href={`/u/${a.person.username}`} className="hover:underline">{a.person.full_name}</Link> : a.person.full_name}
                        {a.shortlisted && <Star aria-label="On your shortlist" className="ml-1 inline h-4 w-4 text-sunset" />}
                      </p>
                      {a.headline && <p className="text-sm text-ink">{a.headline}</p>}
                      <p className="text-xs text-muted">{[a.city, a.skills.join(", ")].filter(Boolean).join(" · ")}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Badge tone={a.status === "rejected" ? "danger" : a.status === "selected" ? "success" : "blue"}>{APP_STATUS_LABEL[a.status] ?? a.status}</Badge>
                        {a.test_score !== null && <Badge tone="verified">Test {a.test_score}%</Badge>}
                      </div>
                      {a.message && <p className="mt-2 whitespace-pre-line text-sm text-ink">&ldquo;{a.message}&rdquo;</p>}
                      {a.interview && <p className="mt-1 text-xs text-muted">Interview: {new Date(a.interview.at).toLocaleString("en-GB")} · {a.interview.place_or_link}</p>}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Select id={`st-${a.id}`} aria-label="Change status" value="" placeholder="Change status..." options={NEXT} onChange={(e) => e.target.value && void setStatus(a, e.target.value)} />
                    <div className="flex flex-wrap justify-end gap-1">
                      {a.cv_id && <a href={fileUrl(a.cv_id)} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><FileText aria-hidden="true" className="h-4 w-4" /> CV</a>}
                      <Button size="sm" variant="ghost" onClick={() => openNotes(a)}><NotebookPen aria-hidden="true" className="h-4 w-4" /> Notes ({a.notes})</Button>
                      <Button size="sm" variant="ghost" onClick={async () => { await companyApi.setShortlist(a.person.id, !a.shortlisted); void load(); }}>
                        <Star aria-hidden="true" className="h-4 w-4" /> {a.shortlisted ? "Unshortlist" : "Talent list"}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Modal open={inviting !== null} title={`Interview invite: ${inviting?.person.full_name ?? ""}`} onClose={() => setInviting(null)}>
        {inviting && (
          <FieldsForm
            idPrefix="iv"
            submitLabel="Send invite"
            fields={[
              { name: "at", label: "Date and time", type: "datetime-local", required: true },
              { name: "mode", label: "Interview", type: "select", required: true, options: [{ value: "online", label: "Online" }, { value: "office", label: "At the office" }] },
              { name: "place_or_link", label: "Meeting link or office address", type: "text", required: true, max: 300 },
              { name: "note", label: "Note", type: "textarea", max: 500 },
            ]}
            onSubmit={async (p) => {
              setItems(await companyApi.setApplicant(inviting.id, "interview", p as never));
              setInviting(null);
            }}
            onCancel={() => setInviting(null)}
          />
        )}
        <p className="mt-3 text-xs text-muted">The applicant gets a notification and a message in their inbox.</p>
      </Modal>
      <Modal open={notesFor !== null} title={`Private notes: ${notesFor?.person.full_name ?? ""}`} onClose={() => { setNotesFor(null); void load(); }}>
        {notesFor && (
          <div className="space-y-4">
            <p className="text-xs text-muted">Only your company sees these notes.</p>
            <ul className="space-y-3">
              {notes.map((n) => (
                <li key={n.id} className="rounded-tile border border-line p-3 text-sm">
                  <p className="whitespace-pre-line text-ink">{n.body}</p>
                  <p className="mt-1 flex justify-between text-xs text-muted">
                    <span>{n.author_name} · {new Date(n.created_at).toLocaleDateString("en-GB")}</span>
                    <button type="button" className="hover:text-red-300" onClick={async () => { await companyApi.deleteNote(n.id); setNotes(notes.filter((x) => x.id !== n.id)); }}>Delete</button>
                  </p>
                </li>
              ))}
            </ul>
            <FieldsForm idPrefix="note" resetOnSuccess submitLabel="Add note"
              fields={[{ name: "body", label: "New note", type: "textarea", required: true, max: 2000 }]}
              onSubmit={async (p) => setNotes(await companyApi.addNote(notesFor.person.id, String(p.body)))} />
          </div>
        )}
      </Modal>
    </>
  );
}
