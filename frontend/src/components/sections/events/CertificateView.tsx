"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Printer } from "lucide-react";
import { eventsApi } from "@/lib/endpoints/events";
import { errorMessage } from "@/lib/api";
import type { Certificate } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { EVENT_KIND } from "@/components/sections/events/EventCard";
import { QrImage } from "@/components/sections/events/QrImage";

/** #76 printable certificate with a public verification code and QR. Fix List 2 #24: also internship
 *  certificates issued by companies (same code and page). */
export function CertificateView({ code }: { code: string }) {
  const [c, setC] = useState<Certificate | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    eventsApi.certificate(code).then(setC).catch((e) => setError(errorMessage(e)));
  }, [code]);
  if (error) return <Alert tone="error">This certificate code is not valid.</Alert>;
  if (!c) return <Spinner />;
  const verify = `${window.location.origin}/certificates/${c.code}`;
  const fmt = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  if (c.kind === "internship") {
    return (
      <>
        {c.revoked ? (
          <Alert tone="error" className="mb-4">This certificate was cancelled by {c.company_name}. It is no longer valid.</Alert>
        ) : (
          <Alert tone="success" className="mb-4"><span className="inline-flex items-center gap-2"><BadgeCheck aria-hidden="true" className="h-4 w-4" /> Verified: issued by {c.company_name} on Tech Family Hub</span></Alert>
        )}
        <div className="print-area mx-auto max-w-3xl border-8 border-double border-blue-800 bg-snow p-10 text-center text-slate-800">
          <p className="text-sm uppercase tracking-[0.3em] text-blue-800">{c.company_name}</p>
          <h1 className="mt-4 font-serif text-4xl font-bold text-slate-900">Internship Certificate</h1>
          <p className="mt-8 text-slate-600">This is to certify that</p>
          <p className="mt-2 font-serif text-3xl font-semibold text-blue-900">{c.name}</p>
          <p className="mt-4 text-slate-600">completed an internship as</p>
          <p className="mt-2 text-xl font-semibold">{c.event_title}</p>
          <p className="mt-1 text-slate-600">from {c.start_date && fmt(c.start_date)} to {c.end_date && fmt(c.end_date)}</p>
          {c.note && <p className="mx-auto mt-4 max-w-xl text-sm italic text-slate-600">{c.note}</p>}
          <div className="mt-10 flex items-end justify-between gap-4 text-left text-xs text-slate-500">
            <div>
              <p className="border-t border-slate-400 pt-1 text-sm text-slate-800">{c.signed_by}</p>
              <p>{c.company_name} · company stamp</p>
            </div>
            <div className="text-right">
              <p>Certificate code</p><p className="font-mono text-sm text-slate-800">{c.code}</p>
              <p className="mt-1">Verify at techfamilyhub.com/certificates/{c.code}</p>
            </div>
            <QrImage value={verify} label="Verification QR code" size={90} />
          </div>
        </div>
        {!c.revoked && (
          <div className="mt-6 flex justify-center">
            <Button onClick={() => { document.body.classList.add("printing-area"); window.print(); document.body.classList.remove("printing-area"); }}>
              <Printer aria-hidden="true" className="h-4 w-4" /> Print / save as PDF
            </Button>
          </div>
        )}
      </>
    );
  }
  return (
    <>
      <Alert tone="success" className="mb-4"><span className="inline-flex items-center gap-2"><BadgeCheck aria-hidden="true" className="h-4 w-4" /> Verified: issued by Tech Family Hub</span></Alert>
      <div className="print-area mx-auto max-w-3xl border-8 border-double border-blue-800 bg-snow p-10 text-center text-slate-800">
        <p className="text-sm uppercase tracking-[0.3em] text-blue-800">Tech Family Hub</p>
        <h1 className="mt-4 font-serif text-4xl font-bold text-slate-900">Certificate of {c.role === "volunteer" ? "Appreciation" : "Participation"}</h1>
        <p className="mt-8 text-slate-600">This is to certify that</p>
        <p className="mt-2 font-serif text-3xl font-semibold text-blue-900">{c.name}</p>
        <p className="mt-4 text-slate-600">{c.role === "volunteer" ? "volunteered at" : "attended"} the {EVENT_KIND[c.event_kind]?.toLowerCase()}</p>
        <p className="mt-2 text-xl font-semibold">{c.event_title}</p>
        <p className="mt-1 text-slate-600">on {new Date(c.event_date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
        <div className="mt-10 flex items-end justify-between text-left text-xs text-slate-500">
          <div><p>Certificate code</p><p className="font-mono text-sm text-slate-800">{c.code}</p><p className="mt-1">Verify at techfamilyhub.com/certificates/{c.code}</p></div>
          <QrImage value={verify} label="Verification QR code" size={90} />
        </div>
      </div>
      <div className="mt-6 flex justify-center">
        <Button onClick={() => { document.body.classList.add("printing-area"); window.print(); document.body.classList.remove("printing-area"); }}>
          <Printer aria-hidden="true" className="h-4 w-4" /> Print / save as PDF
        </Button>
      </div>
    </>
  );
}
