"use client";

import { useState } from "react";
import { careerApi } from "@/lib/endpoints/career";
import { errorMessage } from "@/lib/api";
import { EMPLOYMENT, GENDERS } from "@/lib/career";
import type { FieldDef } from "@/lib/formkit";
import type { Career, CareerBasicsPayload } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { FileField } from "@/components/ui/FileField";
import { Avatar } from "@/components/sections/career/Avatar";

const FIELDS: FieldDef[] = [
  { name: "headline", label: "Headline", type: "text", max: 120, span: 2, placeholder: "Frontend developer · React · Tailwind" },
  { name: "bio", label: "About me", type: "textarea", max: 1500 },
  { name: "date_of_birth", label: "Date of birth", type: "date", required: true, hint: "Private. Never shown on your public profile." },
  { name: "gender", label: "Gender", type: "select", required: true, options: GENDERS, hint: "Private." },
  { name: "phone", label: "Phone number", type: "tel", max: 20, hint: "Private. You choose if it goes on your CV." },
  { name: "employment_status", label: "Current status", type: "select", options: EMPLOYMENT },
  { name: "country", label: "Country", type: "text", required: true, max: 56 },
  { name: "province", label: "Province / state", type: "text", max: 80 },
  { name: "district", label: "District", type: "text", max: 80 },
  { name: "city", label: "City", type: "text", required: true, max: 80 },
  { name: "address", label: "Address", type: "text", max: 200, span: 2, hint: "Private." },
];

export function BasicsSection({ career, onChange }: { career: Career; onChange: (c: Career) => void }) {
  const [saved, setSaved] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const setAvatar = async (id: string) => {
    setPhotoError(null);
    try {
      onChange(await careerApi.update(id ? { avatar_id: id } : { clear_avatar: true }));
    } catch (err) {
      setPhotoError(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="mb-4 font-heading text-base font-semibold text-white">Profile photo</h2>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar id={career.avatar_id} name={career.full_name} size="lg" />
          <FileField id="avatar" kind="avatar" accept="image/*" label="Upload photo" value={career.avatar_id ?? ""} onChange={setAvatar} />
        </div>
        {photoError && <Alert tone="error" className="mt-3">{photoError}</Alert>}
      </Card>
      <Card>
        <h2 className="mb-1 font-heading text-base font-semibold text-white">Basic information</h2>
        <p className="mb-5 text-sm text-muted">
          Date of birth, gender, phone and address stay private: only you and the admins see them.
        </p>
        {saved && <Alert tone="success" className="mb-4">Saved.</Alert>}
        <FieldsForm
          idPrefix="basics"
          fields={FIELDS}
          initial={career as unknown as Record<string, unknown>}
          onSubmit={async (payload) => {
            setSaved(false);
            onChange(await careerApi.saveBasics(payload as unknown as CareerBasicsPayload));
            setSaved(true);
          }}
        />
      </Card>
    </div>
  );
}
