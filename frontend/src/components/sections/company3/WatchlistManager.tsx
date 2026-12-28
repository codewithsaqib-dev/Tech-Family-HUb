"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { companyApi } from "@/lib/endpoints/jobs";
import { errorMessage } from "@/lib/api";
import type { WatchlistEntry } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";

/** #131 private watch list of removed scammers. Never public. */
export function WatchlistManager() {
  const [items, setItems] = useState<WatchlistEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    companyApi.watchlist().then(setItems).catch((e) => setError(errorMessage(e)));
  }, []);
  return (
    <>
      <DashboardHeader title="Scammer watch list" text="Private to admins. New company profiles are checked against it automatically." />
      <Alert tone="info" className="mb-6">Never share this list publicly. Calling someone a scammer in public carries legal risk.</Alert>
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">The list is empty.</p> : (
            <ul className="divide-y divide-line">
              {items.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div><span className="mr-2 rounded bg-white/10 px-1.5 py-0.5 text-xs uppercase text-muted">{w.kind}</span><span className="text-white">{w.value}</span>{w.note && <p className="text-xs text-muted">{w.note}</p>}</div>
                  <Button size="sm" variant="ghost" aria-label={`Remove ${w.value}`} onClick={async () => setItems(await companyApi.watchlistRemove(w.id))}><Trash2 aria-hidden="true" className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-4 font-heading text-base font-semibold text-white">Add</h2>
          <FieldsForm idPrefix="wl" resetOnSuccess submitLabel="Add to list"
            fields={[
              { name: "kind", label: "Type", type: "select", required: true, options: [
                { value: "email", label: "Email" }, { value: "phone", label: "Phone" }, { value: "name", label: "Name" },
                { value: "domain", label: "Website / domain" }, { value: "registration", label: "Registration number" }] },
              { name: "value", label: "Value", type: "text", required: true, max: 254 },
              { name: "note", label: "Why (private note)", type: "textarea", max: 500 },
            ]}
            onSubmit={async (p) => setItems(await companyApi.watchlistAdd(String(p.kind), String(p.value), (p.note as string) ?? undefined))} />
        </Card>
      </div>
    </>
  );
}
