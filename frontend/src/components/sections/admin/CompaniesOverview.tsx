"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, MessageCircle, Phone } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { adminExtraApi } from "@/lib/endpoints/fixlist2";
import { canAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { useAuth } from "@/hooks/useAuth";
import type { CompanyOverview } from "@/types/fixlist2";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Accordion } from "@/components/ui/Accordion";
import { Spinner } from "@/components/ui/Spinner";

const STATES: Array<[CompanyOverview["state"], string, string]> = [
  ["complete", "Ready for verification", "Filled everything: check and approve"],
  ["incomplete", "Profile not finished", "Follow them up: call or message"],
  ["verified", "Verified companies", "Approved and active"],
];

/** Digits only, for wa.me and tel: links (Pakistani numbers become 92...). */
function waNumber(raw: string | null): string | null {
  const d = (raw ?? "").replace(/\D/g, "");
  if (!d) return null;
  return d.startsWith("0") ? `92${d.slice(1)}` : d;
}

/** Fix List 2 #18: every company in one list with its percentage, including those that never opened the profile
 *  form, with the contact person's details and what is missing, so the admin can follow them up. Approving is the
 *  admin's own decision: an incomplete profile only gets a warning. */
export function CompaniesOverview() {
  const { user } = useAuth();
  const [rows, setRows] = useState<CompanyOverview[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => adminExtraApi.companies().then(setRows).catch((e) => setError(errorMessage(e))), []);
  useEffect(() => {
    void load();
  }, [load]);

  if (!user) return null;
  if (!rows) return error ? <Alert tone="error">{error}</Alert> : <Spinner />;
  const mayFollow = canAdmin(user, "companies.follow_up");
  const mayVerify = canAdmin(user, "companies.verify");
  const mayReject = canAdmin(user, "companies.reject");

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const approve = (c: CompanyOverview) => {
    if (c.percent < 100 && !window.confirm(`This company has filled ${c.percent}%. Approve anyway?`)) return;
    void act(c.id, () => api.admin.verifyUser(c.id, true));
  };

  const row = (c: CompanyOverview) => {
    const wa = waNumber(c.whatsapp);
    const tel = waNumber(c.phone);
    return (
      <li key={c.id} className="rounded-tile border border-line p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-medium text-white">
              {c.company_name || c.account_name}
              {c.status === "pending_verification" && <Badge tone="verified">Waiting</Badge>}
              {c.status === "rejected" && <Badge tone="danger">Rejected</Badge>}
              {c.status === "suspended" && <Badge tone="danger">Suspended</Badge>}
            </p>
            <p className="text-xs text-muted">Signed up {formatDate(c.created_at)}{c.submitted_at ? ` · sent ${formatDate(c.submitted_at)}` : ""}</p>
            <div className="mt-2 max-w-sm">
              <p className="mb-1 text-xs text-ink">{c.percent < 35 ? "Basic details only, " : ""}{c.percent}% complete</p>
              <progress className="progress" max={100} value={c.percent} aria-label={`${c.percent}% complete`} />
            </div>
            <p className="mt-2 text-sm text-ink">
              {c.contact_name} · <a href={`mailto:${c.contact_email}`} className="text-link">{c.contact_email}</a>
            </p>
            <p className="mt-1 flex flex-wrap gap-3 text-sm">
              {wa && (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-link">
                  <MessageCircle aria-hidden="true" className="h-4 w-4" /> WhatsApp {c.whatsapp}
                </a>
              )}
              {tel && (
                <a href={`tel:+${tel}`} className="inline-flex items-center gap-1 text-link">
                  <Phone aria-hidden="true" className="h-4 w-4" /> Call {c.phone}
                </a>
              )}
            </p>
            {c.missing.length > 0 && c.state !== "verified" && (
              <details className="mt-2 text-xs text-muted">
                <summary className="cursor-pointer">Missing ({c.missing.length})</summary>
                <p className="mt-1">{c.missing.join(", ")}</p>
              </details>
            )}
            {(c.follow_up_note || c.last_contacted_at) && (
              <p className="mt-2 text-xs text-sunset">
                {c.last_contacted_at && `Last contacted ${formatDate(c.last_contacted_at)}. `}
                {c.follow_up_note}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 md:flex-col md:items-stretch">
            <Link href={`/admin/companies/${c.id}`} className="btn btn-outline btn-sm">Open profile</Link>
            {c.status === "pending_verification" && mayVerify && (
              <Button size="sm" loading={busy === c.id} onClick={() => approve(c)}>Approve</Button>
            )}
            {c.status === "pending_verification" && mayReject && (
              <Button size="sm" variant="danger" disabled={busy === c.id}
                onClick={() => window.confirm("Reject this company?") && void act(c.id, () => api.admin.verifyUser(c.id, false))}>
                Reject
              </Button>
            )}
            {mayFollow && c.state !== "verified" && (
              <>
                <Button size="sm" variant="ghost" disabled={busy === c.id}
                  onClick={() => void act(c.id, () => adminExtraApi.followUp(c.id, { contacted: true }))}>
                  Mark contacted today
                </Button>
                <Button size="sm" variant="ghost" disabled={busy === c.id}
                  onClick={() => {
                    const note = window.prompt("Follow-up note (e.g. 'Will finish on Monday')", c.follow_up_note ?? "");
                    if (note !== null) void act(c.id, () => adminExtraApi.followUp(c.id, { note }));
                  }}>
                  Note
                </Button>
              </>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <>
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {rows.length === 0 ? (
        <EmptyState icon={Building2} title="No companies yet" text="Company sign-ups appear here straight away." />
      ) : (
        <Accordion
          storageKey="admin-companies"
          defaultOpen={["complete", "incomplete"]}
          items={STATES.map(([key, title, hint]) => {
            const list = rows.filter((r) => r.state === key);
            return {
              key,
              title: `${title} (${list.length})`,
              summary: hint,
              content: () => (list.length ? <ul className="space-y-3">{list.map(row)}</ul> : <p className="text-sm text-muted">None.</p>),
            };
          })}
        />
      )}
    </>
  );
}
