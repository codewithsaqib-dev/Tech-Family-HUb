"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, FileText } from "lucide-react";
import { api, errorMessage, fileUrl } from "@/lib/api";
import { companyApi } from "@/lib/endpoints/jobs";
import type { AdminCompany } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CompanyLogo } from "@/components/sections/jobs3/CompanyLogo";

const CHECKS: Array<[string, string]> = [
  ["registration_checked", "Registration number checked on the SECP / FBR / PSEB website"],
  ["documents_reviewed", "Registration document reviewed"],
  ["letter_reviewed", "Authorization letter reviewed (letterhead, stamp, signature)"],
  ["photos_reviewed", "Office photos and Google Maps location reviewed"],
  ["call_done", "Verification call with the Contact Person done"],
];

/** #40 admin side: full company profile, private documents, checklist and verification call log. */
export function AdminCompanyReview({ id }: { id: string }) {
  const [c, setC] = useState<AdminCompany | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    companyApi.adminGet(id).then(setC).catch((e) => setMsg({ tone: "error", text: errorMessage(e) }));
  }, [id]);

  if (!c) return msg ? <Alert tone="error">{msg.text}</Alert> : <Spinner />;
  const v = c.verification;
  const doc = (fid: string | null, label: string) =>
    fid ? <a href={fileUrl(fid)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-electric hover:underline"><FileText aria-hidden="true" className="h-4 w-4" />{label}</a> : <span className="text-red-300">{label}: missing</span>;

  const decide = async (approve: boolean) => {
    // Fix List 2 #18: approving stays the admin's own decision; an incomplete profile is a warning, not a wall.
    if (approve && (!c.is_complete || !c.checklist_complete)) {
      const why = [
        !c.is_complete ? `This company has filled ${c.percent}% of its profile.` : "",
        !c.checklist_complete ? "The verification checklist is not finished." : "",
      ].filter(Boolean).join(" ");
      if (!window.confirm(`${why} Approve anyway?`)) return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await api.admin.verifyUser(c.user_id, approve);
      setC(await companyApi.adminGet(id));
      setMsg({ tone: "success", text: approve ? "Company verified." : "Company rejected." });
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DashboardHeader title={c.company_name ?? c.account_name} text={`${c.account_email} · account ${c.account_status}`} action={<Link href="/admin/companies" className="btn btn-outline btn-sm">Back</Link>} />
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}
      {v.watchlist_hits && v.watchlist_hits.length > 0 && (
        <Alert tone="error" className="mb-4">
          <p className="inline-flex items-center gap-2 font-semibold"><AlertTriangle aria-hidden="true" className="h-4 w-4" /> Watch list match</p>
          <ul className="mt-1 list-disc pl-5 text-sm">{v.watchlist_hits.map((h) => <li key={h}>{h}</li>)}</ul>
        </Alert>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <div className="flex items-start gap-4">
              <CompanyLogo id={c.logo_id} size="lg" />
              <div>
                <p className="text-sm text-muted">{c.submitted_at ? `Sent ${new Date(c.submitted_at).toLocaleString("en-GB")}` : "Not sent yet"}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge tone={c.is_complete ? "success" : "danger"}>{c.is_complete ? "Form complete" : `${c.missing.length} missing`}</Badge>
                  <Badge tone={c.checklist_complete ? "success" : "blue"}>{c.checklist_complete ? "Checklist done" : "Checklist open"}</Badge>
                </div>
              </div>
            </div>
            {c.missing.length > 0 && <p className="mt-3 text-xs text-muted">Missing: {c.missing.join(", ")}</p>}
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              {([
                ["About", c.about], ["Founded", c.founded_year], ["Team size", c.team_size], ["Work mode", c.work_mode],
                ["Fields", c.fields.join(", ")], ["Services", c.services.join(", ")],
                ["Address", [c.address, c.city, c.province, c.country].filter(Boolean).join(", ")],
                ["Website", c.website], ["Official email", c.official_email], ["Office phone", c.office_phone], ["LinkedIn", c.linkedin_page],
                ["Registration", `${c.registration_type ?? "-"} ${c.registration_number ?? ""}`], ["Maps", c.maps_url],
                ["Hiring roles", c.hiring_roles.join(", ")], ["Internships", c.offers_internships === null ? "-" : c.offers_internships ? "Yes" : "No"],
              ] as Array<[string, unknown]>).map(([k, val]) => (
                <div key={k} className={k === "About" ? "sm:col-span-2" : ""}>
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="whitespace-pre-line break-words text-white">{val ? String(val) : "-"}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Contact Person (private)</h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {Object.entries(c.contact).map(([k, val]) => (
                <div key={k}><dt className="text-xs capitalize text-muted">{k.replace("_", " ")}</dt><dd className="break-words text-white">{String(val)}</dd></div>
              ))}
            </dl>
            <div className="mt-4 flex flex-wrap gap-4 text-sm">
              {doc(c.registration_doc_id, "Registration document")}
              {doc(c.authorization_letter_id, "Authorization letter")}
            </div>
          </Card>
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Office photos</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {c.office_photo_ids.map((pid) => (
                <li key={pid}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo */}
                  <a href={fileUrl(pid)} target="_blank" rel="noreferrer"><img src={fileUrl(pid)} alt="" className="aspect-[4/3] w-full rounded-tile object-cover" /></a>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="space-y-2">
            <h2 className="mb-2 font-heading text-base font-semibold text-white">Verification checklist</h2>
            {CHECKS.map(([key, label]) => (
              <Checkbox key={key} id={`chk-${key}`} label={label} checked={v[key] === true}
                onChange={async (e) => setC(await companyApi.adminChecklist(id, { [key]: e.target.checked }))} />
            ))}
          </Card>
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Verification call</h2>
            {typeof v.call_by === "string" && <p className="mb-3 text-xs text-muted">Last update by {v.call_by} on {new Date(String(v.call_at)).toLocaleString("en-GB")}</p>}
            <FieldsForm
              idPrefix="call"
              submitLabel="Save call log"
              initial={{ call_outcome: v.call_outcome ?? "", call_notes: v.call_notes ?? "" }}
              fields={[
                { name: "call_outcome", label: "Outcome", type: "select", required: true, options: [{ value: "genuine", label: "Genuine" }, { value: "doubtful", label: "Doubtful" }, { value: "fake", label: "Fake" }] },
                { name: "call_notes", label: "Notes", type: "textarea", max: 1000 },
              ]}
              onSubmit={async (p) => setC(await companyApi.adminChecklist(id, { ...p, call_done: true }))}
            />
          </Card>
          <Card className="flex flex-wrap gap-2">
            <Button onClick={() => decide(true)} loading={busy}>Verify company</Button>
            <Button variant="danger" onClick={() => decide(false)} disabled={busy}>Reject</Button>
            <p className="w-full text-xs text-muted">
              Profile {c.percent}% complete{c.checklist_complete ? ", checklist done" : ", checklist not finished"}. You can still approve it
              yourself (you will be asked to confirm); the company fills the rest later.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
