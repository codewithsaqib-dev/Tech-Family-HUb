"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, ExternalLink } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { featuresApi } from "@/lib/endpoints/fixlist2";
import { formatDate } from "@/lib/format";
import type { InternshipCert } from "@/types/fixlist2";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";

/** Fix List 2 #24: when an internship ends, the company issues a certificate with a code and QR. Anyone can check
 *  the code on the verify page; the intern sees it in their profile and can save it as a PDF. */
export function CompanyCertificates() {
  const [items, setItems] = useState<InternshipCert[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    featuresApi.companyCerts().then(setItems).catch((e) => setError(errorMessage(e)));
  }, []);

  return (
    <>
      <DashboardHeader title="Internship certificates" text="Issue a certificate when an internship ends. Each one has a code and QR anyone can check." />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      <Card className="mb-6">
        <h2 className="mb-1 font-heading text-lg font-semibold text-white">Issue a certificate</h2>
        <p className="mb-4 text-sm text-muted">
          If the intern is a member, type the email they use here: the certificate then shows in their profile.
        </p>
        <FieldsForm
          idPrefix="cert"
          resetOnSuccess
          submitLabel="Issue certificate"
          fields={[
            { name: "intern_name", label: "Intern's full name", type: "text", required: true, max: 100 },
            { name: "intern_email", label: "Intern's email on Tech Family Hub (optional)", type: "email", max: 254 },
            { name: "role", label: "Role", type: "text", required: true, max: 120, placeholder: "e.g. Frontend Developer Intern" },
            { name: "signed_by", label: "Signed by (name and designation)", type: "text", required: true, max: 100, placeholder: "e.g. Sara Khan, CEO" },
            { name: "start_date", label: "Start date", type: "date", required: true },
            { name: "end_date", label: "End date", type: "date", required: true },
            { name: "note", label: "A line about the work (optional)", type: "textarea", max: 300, rows: 2 },
          ]}
          onSubmit={async (p) => {
            setError(null);
            const list = await featuresApi.issueCert(p as never);
            setItems(list);
            setNotice(`Certificate issued. Code: ${list[0]?.code}.`);
          }}
        />
      </Card>
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState icon={Award} title="No certificates yet" text="Certificates you issue appear here." />
      ) : (
        <ul className="space-y-3">
          {items.map((c) => (
            <li key={c.id}>
              <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-medium text-white">
                    {c.intern_name} <span className="text-sm font-normal text-muted">· {c.role}</span>
                    {c.revoked_at && <Badge tone="danger">Cancelled</Badge>}
                    {c.intern_id && <Badge tone="success">In their profile</Badge>}
                  </p>
                  <p className="text-xs text-muted">
                    {formatDate(c.start_date)} – {formatDate(c.end_date)} · code <span className="font-mono">{c.code}</span>
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/certificates/${c.code}`} className="btn btn-outline btn-sm" target="_blank">
                    <ExternalLink aria-hidden="true" className="h-4 w-4" /> View
                  </Link>
                  {!c.revoked_at && (
                    <Button size="sm" variant="ghost" onClick={async () => {
                      if (!window.confirm(`Cancel the certificate of ${c.intern_name}? The verify page will say it was cancelled.`)) return;
                      try { setItems(await featuresApi.revokeCert(c.id)); } catch (e) { setError(errorMessage(e)); }
                    }}>Cancel</Button>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The intern's side: certificates companies issued to them (in the Career profile). */
export function MyInternshipCertificates() {
  const [items, setItems] = useState<InternshipCert[] | null>(null);
  useEffect(() => {
    featuresApi.myCerts().then(setItems).catch(() => setItems([]));
  }, []);
  if (!items) return <Spinner />;
  if (!items.length) return <p className="text-sm text-muted">When a company on Tech Family Hub issues you an internship certificate, it appears here.</p>;
  return (
    <ul className="space-y-2">
      {items.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-tile border border-line p-3">
          <div>
            <p className="text-sm font-medium text-white">{c.role} · {c.company_name}</p>
            <p className="text-xs text-muted">{formatDate(c.start_date)} – {formatDate(c.end_date)}</p>
          </div>
          <Link href={`/certificates/${c.code}`} className="btn btn-outline btn-sm">View / download PDF</Link>
        </li>
      ))}
    </ul>
  );
}
