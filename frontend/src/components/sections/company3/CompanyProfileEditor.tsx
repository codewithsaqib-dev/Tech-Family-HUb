"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink, Send } from "lucide-react";
import { companyApi } from "@/lib/endpoints/jobs";
import { errorMessage } from "@/lib/api";
import { FIELDS } from "@/lib/constants";
import type { FieldDef } from "@/lib/formkit";
import type { CompanyProfile } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PhotoListField } from "@/components/sections/company3/PhotoListField";
import { Accordion } from "@/components/ui/Accordion";
import { canCompany } from "@/lib/auth";
import { useAuth } from "@/hooks/useAuth";

const opt = (pairs: Array<[string, string]>) => pairs.map(([value, label]) => ({ value, label }));
const YES_NO = opt([["yes", "Yes"], ["no", "No"]]);

interface Section {
  key: string;
  title: string;
  text?: string;
  fields: FieldDef[];
  toPayload?: (p: Record<string, unknown>) => Record<string, unknown>;
  toInitial?: (c: CompanyProfile) => Record<string, unknown>;
}

const SECTIONS: Section[] = [
  {
    key: "basic",
    title: "1. Basic details",
    fields: [
      { name: "company_name", label: "Company name", type: "text", required: true, max: 120 },
      { name: "slug", label: "Public page link", type: "text", required: true, max: 60, hint: "techfamilyhub.com/companies/your-link (letters, numbers, hyphens)" },
      { name: "logo_id", label: "Logo", type: "file", kind: "logo", accept: "image/*" },
      { name: "about", label: "About / Description", type: "textarea", required: true, max: 3000, placeholder: "We are a software house in Swat that builds websites and mobile apps." },
      { name: "founded_year", label: "Year founded", type: "number", required: true, min: 1950, max: 2100 },
      { name: "team_size", label: "Team size", type: "select", required: true, options: opt([["1-10", "1-10"], ["11-50", "11-50"], ["51-200", "51-200"], ["200+", "200+"]]) },
    ],
  },
  {
    key: "work",
    title: "2. Work, address and work mode",
    fields: [
      { name: "fields_text", label: "Fields you work in", type: "tags", required: true, hint: `Comma separated, from: ${FIELDS.map((f) => f.label).join(", ")}` },
      { name: "services", label: "Services", type: "tags", required: true, maxItems: 20, placeholder: "Websites, Mobile apps, UI/UX" },
      { name: "work_mode", label: "Work mode", type: "select", required: true, options: opt([["onsite", "On-site (office only)"], ["remote", "Remote (online only)"], ["hybrid", "Hybrid (both)"]]) },
      { name: "country", label: "Country", type: "text", required: true, max: 56 },
      { name: "province", label: "Province", type: "text", required: true, max: 80 },
      { name: "city", label: "City", type: "text", required: true, max: 80 },
      { name: "address", label: "Full address", type: "text", required: true, max: 200, span: 2 },
      { name: "maps_url", label: "Google Maps location link", type: "url", required: true, max: 500, span: 2, hint: "Open Google Maps, find your office, Share, Copy link." },
    ],
    toInitial: (c) => ({ ...c, fields_text: c.fields.map((f) => FIELDS.find((x) => x.value === f)?.label ?? f) }),
    toPayload: (p) => {
      const { fields_text: text, ...rest } = p;
      const fields = (text as string[]).map((t) => FIELDS.find((f) => f.label.toLowerCase() === t.toLowerCase() || f.value === t)?.value).filter(Boolean);
      return { ...rest, fields };
    },
  },
  {
    key: "contact",
    title: "3. Company contact and registration",
    text: "A company that is not registered may be fake. At least one registration number is required. Admins check it on the SECP or FBR website.",
    fields: [
      { name: "website", label: "Website", type: "url", required: true, max: 300 },
      { name: "official_email", label: "Official email", type: "email", required: true, max: 254 },
      { name: "office_phone", label: "Office phone", type: "tel", required: true, max: 20 },
      { name: "linkedin_page", label: "LinkedIn page", type: "url", required: true, max: 300 },
      { name: "registration_type", label: "Registration type", type: "select", required: true, options: opt([["secp", "SECP (private limited)"], ["ntn", "FBR NTN (sole proprietor / partnership)"], ["pseb", "PSEB"], ["foreign", "Foreign company registration"]]) },
      { name: "registration_number", label: "Registration number", type: "text", required: true, max: 60 },
      { name: "registration_doc_id", label: "Registration document (certificate of incorporation, NTN or PSEB certificate)", type: "file", kind: "registration_doc" },
    ],
  },
  {
    key: "person",
    title: "4. Contact Person (runs this account)",
    text: "Private: only admins see these details. The email must be on your company's domain, not Gmail or Yahoo.",
    fields: [
      { name: "c_name", label: "Full name", type: "text", required: true, max: 100 },
      { name: "c_designation", label: "Designation", type: "text", required: true, max: 80, placeholder: "CEO, Founder, Manager, HR..." },
      { name: "c_email", label: "Email (on company domain)", type: "email", required: true, max: 254 },
      { name: "c_phone", label: "Phone", type: "tel", required: true, max: 20 },
      { name: "c_whatsapp", label: "WhatsApp", type: "tel", required: true, max: 20 },
      { name: "c_profile_url", label: "LinkedIn or other profile link", type: "url", required: true, max: 300 },
      { name: "authorization_letter_id", label: "Authorization letter (on letterhead, stamped and signed)", type: "file", kind: "authorization_letter", hint: "Download the sample letter below." },
    ],
    toInitial: (c) => ({
      c_name: c.contact.name, c_designation: c.contact.designation, c_email: c.contact.email, c_phone: c.contact.phone,
      c_whatsapp: c.contact.whatsapp, c_profile_url: c.contact.profile_url, authorization_letter_id: c.authorization_letter_id,
    }),
    toPayload: (p) => ({
      contact: { name: p.c_name, designation: p.c_designation, email: p.c_email, phone: p.c_phone, whatsapp: p.c_whatsapp, profile_url: p.c_profile_url },
      authorization_letter_id: p.authorization_letter_id,
    }),
  },
  {
    key: "hiring",
    title: "5. Social links and hiring",
    text: "Add only the social links you have.",
    fields: [
      { name: "facebook", label: "Facebook", type: "url", max: 300 },
      { name: "instagram", label: "Instagram", type: "url", max: 300 },
      { name: "github", label: "GitHub", type: "url", max: 300 },
      { name: "hiring_roles", label: "Roles you usually hire for", type: "tags", required: true, maxItems: 20, span: 2 },
      { name: "internships", label: "Do you offer internships?", type: "select", required: true, options: YES_NO },
    ],
    toInitial: (c) => ({ ...c.socials, hiring_roles: c.hiring_roles, internships: c.offers_internships === null ? "" : c.offers_internships ? "yes" : "no" }),
    toPayload: (p) => ({
      socials: { facebook: p.facebook, instagram: p.instagram, github: p.github },
      hiring_roles: p.hiring_roles,
      offers_internships: p.internships === "yes",
    }),
  },
  {
    key: "culture",
    title: "7. Company culture (optional, shown on your page)",
    fields: [
      { name: "benefits", label: "Benefits", type: "tags", maxItems: 15, span: 2, placeholder: "Health insurance, Flexible hours, Training" },
      { name: "office_life", label: "Office life", type: "textarea", max: 1500 },
    ],
    toInitial: (c) => ({ benefits: c.culture.benefits ?? [], office_life: c.culture.office_life ?? "" }),
    toPayload: (p) => ({ culture: { benefits: p.benefits, office_life: p.office_life } }),
  },
];

/** Which required parts (the API's "missing" labels) belong to which section. */
const SECTION_NEEDS: Record<string, string[]> = {
  basic: ["Company name", "Public page link", "Logo", "About / Description", "Year founded", "Team size"],
  work: ["Fields you work in", "Services", "Work mode", "Country", "Province", "City", "Full address", "Google Maps location"],
  contact: ["Website", "Official email", "Office phone", "LinkedIn page", "Registration type", "Registration number", "Registration document"],
  person: ["Contact Person details", "Authorization letter", "Contact Person email on the company's own domain"],
  hiring: ["Roles you usually hire for", "Internships (yes / no)"],
  photos: ["Office photos (2 or more)"],
};

function sectionSummary(key: string, c: CompanyProfile): string | undefined {
  const needs = SECTION_NEEDS[key];
  if (!needs) return "Optional";
  const left = c.missing.filter((m) => needs.includes(m));
  return left.length ? `Missing: ${left.join(", ")}` : "Filled";
}

/** Fix List 2 #18: the profile's progress as a percentage with a bar ("Your profile is 40% complete"). */
export function CompanyProgress({ percent }: { percent: number }) {
  return (
    <div>
      <p className="mb-1.5 flex items-center justify-between text-sm">
        <span className="font-medium text-white">Your profile is {percent}% complete</span>
        <span className="text-xs text-muted">{percent}%</span>
      </p>
      <progress className="progress" max={100} value={percent} aria-label={`Company profile ${percent}% complete`} />
    </div>
  );
}

/** #40 Company profile form: saved section by section. Fix List 2: a percentage instead of a count (#18), the
 *  profile goes for verification by itself once everything is filled, and the sections open and close (#19). */
export function CompanyProfileEditor() {
  const { user } = useAuth();
  const [c, setC] = useState<CompanyProfile | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    companyApi.mine().then(setC).catch((e) => setMsg({ tone: "error", text: errorMessage(e) }));
  }, []);

  if (!c) return msg ? <Alert tone="error">{msg.text}</Alert> : <Spinner />;

  const save = async (payload: Record<string, unknown>) => {
    setMsg(null);
    const before = c.submitted_at;
    const next = await companyApi.update(payload);
    setC(next);
    setMsg({
      tone: "success",
      text: !before && next.submitted_at
        ? "Saved. Your profile is complete and has been sent to our team for verification."
        : "Saved.",
    });
  };

  const submit = async () => {
    setSubmitting(true);
    setMsg(null);
    try {
      setC(await companyApi.submit());
      setMsg({ tone: "success", text: "Sent for verification. An admin will check your documents and call your Contact Person." });
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  // Fix List 2 #17: the owner, or a team member whose role may edit the profile.
  const readOnly = !user || !canCompany(user, "profile.edit");
  const onSave = async (p: Record<string, unknown>) => {
    try {
      await save(p);
    } catch (e) {
      setMsg({ tone: "error", text: errorMessage(e) });
      throw e;
    }
  };

  return (
    <>
      <DashboardHeader
        title="Company profile"
        text="Fill every section (social links are optional). When everything is filled, it goes to our team for verification by itself."
        action={c.slug && c.submitted_at ? (
          <Link href={`/companies/${c.slug}`} className="btn btn-outline btn-sm"><ExternalLink aria-hidden="true" className="h-4 w-4" /> Public page</Link>
        ) : undefined}
      />
      <Card className="mb-6 space-y-3">
        <CompanyProgress percent={c.percent} />
        {c.is_verified ? (
          <p className="inline-flex items-center gap-2 text-success"><CheckCircle2 aria-hidden="true" className="h-5 w-5" /> Verified company</p>
        ) : c.submitted_at ? (
          <p className="text-sm text-sunset">
            Sent for verification on {new Date(c.submitted_at).toLocaleDateString("en-GB")}. Our team usually checks within 24-48 hours; we may call your contact person.
          </p>
        ) : c.is_complete ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-white">The form is complete. Send it for verification.</p>
            <Button onClick={submit} loading={submitting}><Send aria-hidden="true" className="h-4 w-4" /> Send for verification</Button>
          </div>
        ) : (
          <details className="group">
            <summary className="cursor-pointer list-none text-sm text-muted [&::-webkit-details-marker]:hidden">
              What is still missing? <span className="text-link">Show</span>
            </summary>
            <ul className="mt-2 flex flex-wrap gap-2">
              {c.missing.map((m) => (<li key={m} className="rounded-full border border-line px-3 py-1 text-xs text-muted">{m}</li>))}
            </ul>
          </details>
        )}
        {readOnly && <p className="text-xs text-muted">View only: your company role does not allow changes.</p>}
      </Card>
      {msg && <Alert tone={msg.tone} className="mb-6">{msg.text}</Alert>}
      <Accordion
        storageKey="company-profile"
        items={[
          ...SECTIONS.slice(0, 5).map((s) => ({
            key: s.key,
            title: s.title,
            summary: sectionSummary(s.key, c),
            content: () => <SectionCard section={s} c={c} onSave={onSave} readOnly={readOnly} />,
          })),
          {
            key: "photos",
            title: "6. Office photos",
            summary: sectionSummary("photos", c),
            content: () => (
              <>
                <p className="mb-4 text-sm text-muted">2-6 photos of the office outside and inside. Admins review them during verification.</p>
                <PhotoListField id="office-photos" kind="office_photo" max={6} value={c.office_photo_ids}
                  onChange={(ids) => !readOnly && void save({ office_photo_ids: ids }).catch((e) => setMsg({ tone: "error", text: errorMessage(e) }))} />
                <div className="mt-4">
                  <Checkbox id="show-photos" label="Show these photos on our public company page" checked={c.show_office_photos} disabled={readOnly}
                    onChange={(e) => void save({ show_office_photos: e.target.checked })} />
                </div>
              </>
            ),
          },
          {
            key: "culture",
            title: SECTIONS[5]!.title,
            summary: "Optional",
            content: () => (
              <SectionCard section={SECTIONS[5]!} c={c} onSave={onSave} readOnly={readOnly}>
                <div className="mb-4">
                  <p className="label">Team photos</p>
                  <PhotoListField id="culture-photos" kind="office_photo" max={8} value={c.culture.photo_ids ?? []}
                    onChange={(ids) => !readOnly && void save({ culture: { ...c.culture, photo_ids: ids } })} />
                </div>
              </SectionCard>
            ),
          },
          {
            key: "letter",
            title: "Sample authorization letter",
            summary: "Copy it onto your letterhead, sign and stamp it",
            content: () => (
              <pre className="whitespace-pre-wrap rounded-tile bg-night/40 p-4 text-xs text-ink">{`[COMPANY LETTERHEAD]
Date: __________

To: Tech Family Hub (techfamilyhub.com)

Subject: Authorization to manage our company account

We confirm that [FULL NAME], [DESIGNATION], email [NAME@COMPANYDOMAIN.COM],
phone [NUMBER], is authorized to create and manage the account of [COMPANY NAME]
(Registration: [SECP / NTN / PSEB NUMBER]) on Tech Family Hub, and to post job and
internship opportunities on our behalf.

[COMPANY NAME] is responsible for every opportunity posted from this account.

Signature: __________   Name: __________   Designation: __________
Company stamp`}</pre>
            ),
          },
        ]}
      />
    </>
  );
}

function SectionCard({ section, c, onSave, readOnly, children }: {
  section: Section; c: CompanyProfile; onSave: (p: Record<string, unknown>) => Promise<void>; readOnly: boolean; children?: React.ReactNode;
}) {
  const initial = section.toInitial ? section.toInitial(c) : (c as unknown as Record<string, unknown>);
  return (
    <div>
      {section.text && <p className="mb-4 text-sm text-muted">{section.text}</p>}
      {children}
      {readOnly ? (
        <p className="text-sm text-muted">View only.</p>
      ) : (
        <FieldsForm
          idPrefix={`co-${section.key}`}
          fields={section.fields}
          initial={initial}
          submitLabel="Save section"
          onSubmit={async (p) => onSave(section.toPayload ? section.toPayload(p) : p)}
        />
      )}
    </div>
  );
}
