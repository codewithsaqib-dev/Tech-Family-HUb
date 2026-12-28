"use client";

import { useState } from "react";
import { careerApi } from "@/lib/endpoints/career";
import type { FieldDef } from "@/lib/formkit";
import type { Career, FreelanceInfo } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

const FIELDS: FieldDef[] = [
  { name: "services", label: "Services you offer", type: "tags", maxItems: 12, span: 2, placeholder: "Landing pages, WordPress fixes, Logo design" },
  { name: "rate", label: "Your rate", type: "text", max: 60, placeholder: "Rs 2,000 per hour, or from Rs 15,000 per website" },
  { name: "weekly_hours", label: "Hours per week", type: "number", min: 1, max: 80 },
  { name: "available_from", label: "Available from", type: "date" },
  ...DAYS.map((d) => ({ name: `day_${d}`, label: `Available ${d.toUpperCase()}`, type: "checkbox" as const })),
  { name: "note", label: "Note for clients", type: "textarea", max: 300 },
];

/** #24 freelancer page details and #99 availability. Shown on the public profile of freelancers. */
export function FreelanceSection({ career, onChange }: { career: Career; onChange: (c: Career) => void }) {
  const [saved, setSaved] = useState(false);
  const f = career.freelance;
  const initial: Record<string, unknown> = { ...f };
  for (const d of DAYS) initial[`day_${d}`] = (f.days ?? []).includes(d);

  return (
    <Card>
      <h2 className="mb-1 font-heading text-base font-semibold text-white">Freelance services & availability</h2>
      <p className="mb-5 text-sm text-muted">
        Shown on your public profile when you are a freelancer or your status is &quot;Available for freelance&quot;.
      </p>
      {saved && <Alert tone="success" className="mb-4">Saved.</Alert>}
      <FieldsForm
        idPrefix="freelance"
        fields={FIELDS}
        initial={initial}
        onSubmit={async (p) => {
          setSaved(false);
          const days = DAYS.filter((d) => p[`day_${d}`] === true);
          const data: FreelanceInfo = {
            services: p.services as string[],
            rate: (p.rate as string) ?? null,
            weekly_hours: (p.weekly_hours as number) ?? null,
            available_from: (p.available_from as string) ?? null,
            days,
            note: (p.note as string) ?? null,
          };
          onChange(await careerApi.update({ freelance: data }));
          setSaved(true);
        }}
      />
    </Card>
  );
}
