"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { companyApi } from "@/lib/endpoints/jobs";
import { FIELDS, FIELD_LABEL, JOB_WORK_MODE_LABEL } from "@/lib/constants";
import { useDebounce } from "@/hooks/useDebounce";
import type { FieldKey } from "@/types";
import type { CompanyCard } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { CompanyLogo } from "@/components/sections/jobs3/CompanyLogo";

/** Verified companies (#32), with internship filter for students. */
export function CompaniesDirectory() {
  const [items, setItems] = useState<CompanyCard[] | null>(null);
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [field, setField] = useState("");
  const [interns, setInterns] = useState(false);
  const dq = useDebounce(q, 300);
  const dcity = useDebounce(city, 300);

  useEffect(() => {
    companyApi.list({ q: dq || undefined, city: dcity || undefined, field: field || undefined, internships: interns || undefined })
      .then(setItems).catch(() => setItems([]));
  }, [dq, dcity, field, interns]);

  return (
    <>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input id="c-q" aria-label="Company name" placeholder="Company name" value={q} onChange={(e) => setQ(e.target.value)} />
        <Input id="c-city" aria-label="City" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
        <Select id="c-field" aria-label="Field" value={field} onChange={(e) => setField(e.target.value)} options={FIELDS} placeholder="All fields" />
        <Checkbox id="c-interns" label="Offers internships" checked={interns} onChange={(e) => setInterns(e.target.checked)} />
      </div>
      {!items ? <Spinner /> : items.length === 0 ? (
        <EmptyState icon={Building2} title="No companies found" text="Only companies verified by our team are listed." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <li key={c.slug}>
              <Card lift className="h-full">
                <Link href={`/companies/${c.slug}`} className="flex items-start gap-3">
                  <CompanyLogo id={c.logo_id} />
                  <div className="min-w-0">
                    <p className="font-heading font-semibold text-white">{c.company_name}</p>
                    <p className="text-sm text-muted">{[c.city, c.work_mode ? JOB_WORK_MODE_LABEL[c.work_mode] : null, c.team_size ? `${c.team_size} people` : null].filter(Boolean).join(" · ")}</p>
                    <p className="mt-1 text-xs text-muted">{c.fields.map((f) => FIELD_LABEL[f as FieldKey] ?? f).join(", ")}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone="verified">Verified</Badge>
                      {c.open_jobs > 0 && <Badge tone="success">{c.open_jobs} open</Badge>}
                      {c.offers_internships && <Badge tone="blue">Internships</Badge>}
                    </div>
                  </div>
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
