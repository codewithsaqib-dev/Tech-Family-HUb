"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, ApiError, errorMessage } from "@/lib/api";
import { EXPERIENCE_LEVELS, FIELDS, LOOKING_FOR } from "@/lib/constants";
import {
  profileSchema,
  toProfilePayload,
  type ProfileValues,
} from "@/lib/validators";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Chip } from "@/components/ui/Chip";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Radio } from "@/components/ui/Radio";
import type { User } from "@/types";

function toValues(user: User): ProfileValues {
  const p = user.profile;
  return {
    full_name: user.full_name,
    whatsapp: p?.whatsapp ?? "",
    phone: p?.phone ?? "",
    city: p?.city ?? "",
    institution: p?.institution ?? "",
    fields: p?.fields ?? [],
    level: p?.level ?? ("" as ProfileValues["level"]),
    linkedin_url: p?.linkedin_url ?? "",
    github_url: p?.github_url ?? "",
    portfolio_url: p?.portfolio_url ?? "",
    other_url: p?.other_url ?? "",
    looking_for: p?.looking_for ?? [],
  };
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value];
}

export function ProfileForm({ user }: { user: User }) {
  const { setUser } = useAuth();
  const [saved, setSaved] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const isCompany = user.role === "company" || user.role === "client";

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: toValues(user),
  });

  const onSubmit = async (values: ProfileValues) => {
    setSaved(false);
    setServerError(null);
    try {
      const updated = await api.users.updateMe(toProfilePayload(values));
      setUser(updated);
      reset(toValues(updated));
      setSaved(true);
    } catch (err) {
      if (err instanceof ApiError) {
        for (const [field, msg] of Object.entries(err.fieldErrors)) {
          if (field in values)
            setError(field as keyof ProfileValues, { message: msg });
        }
      }
      setServerError(errorMessage(err));
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="glass-card p-5 sm:p-6"
    >
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <FormField
          id="pf-name"
          label={isCompany ? "Account name" : "Full Name"}
          required
          error={errors.full_name?.message}
        >
          <Input
            id="pf-name"
            autoComplete="name"
            error={errors.full_name?.message}
            {...register("full_name")}
          />
        </FormField>
        <FormField
          id="pf-email"
          label="Email"
          hint="Email changes go through support for now."
        >
          <Input
            id="pf-email"
            value={user.email}
            readOnly
            disabled
            className="opacity-70"
          />
        </FormField>
        <FormField
          id="pf-whatsapp"
          label="WhatsApp Number"
          error={errors.whatsapp?.message}
        >
          <Input
            id="pf-whatsapp"
            type="tel"
            placeholder="03XX XXXXXXX"
            error={errors.whatsapp?.message}
            {...register("whatsapp")}
          />
        </FormField>
        <FormField id="pf-phone" label="Phone Number" error={errors.phone?.message}>
          <Input id="pf-phone" type="tel" placeholder="03XX XXXXXXX" error={errors.phone?.message} {...register("phone")} />
        </FormField>
        <FormField
          id="pf-city"
          label="City"
          required
          error={errors.city?.message}
        >
          <Input
            id="pf-city"
            error={errors.city?.message}
            {...register("city")}
          />
        </FormField>
        <FormField
          id="pf-institution"
          label={isCompany ? "Company name" : "University / Company"}
          error={errors.institution?.message}
          className="sm:col-span-2"
        >
          <Input
            id="pf-institution"
            error={errors.institution?.message}
            {...register("institution")}
          />
        </FormField>

        <FormField
          as="legend"
          id="pf-fields"
          label="My Fields"
          required
          error={errors.fields?.message}
          className="sm:col-span-2"
        >
          <Controller
            control={control}
            name="fields"
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {FIELDS.map((f) => (
                  <Chip
                    key={f.value}
                    active={field.value.includes(f.value)}
                    onClick={() => field.onChange(toggle(field.value, f.value))}
                  >
                    {f.label}
                  </Chip>
                ))}
              </div>
            )}
          />
        </FormField>

        {/* Fix List 2 #15: members only; a company sets the level on each job. */}
        {!isCompany && (
        <FormField
          as="legend"
          id="pf-level"
          label="Experience Level"
          required
          error={errors.level?.message}
          className="sm:col-span-2"
        >
          <div className="flex flex-wrap gap-x-6">
            {EXPERIENCE_LEVELS.map((l) => (
              <Radio
                key={l.value}
                id={`pf-level-${l.value}`}
                value={l.value}
                label={l.label}
                {...register("level")}
              />
            ))}
          </div>
        </FormField>
        )}

        <FormField
          id="pf-linkedin"
          label="LinkedIn URL"
          error={errors.linkedin_url?.message}
        >
          <Input
            id="pf-linkedin"
            type="url"
            placeholder="https://linkedin.com/in/..."
            error={errors.linkedin_url?.message}
            {...register("linkedin_url")}
          />
        </FormField>
        <FormField
          id="pf-github"
          label="GitHub URL"
          error={errors.github_url?.message}
        >
          <Input
            id="pf-github"
            type="url"
            placeholder="https://github.com/..."
            error={errors.github_url?.message}
            {...register("github_url")}
          />
        </FormField>
        <FormField
          id="pf-portfolio"
          label="Portfolio URL"
          error={errors.portfolio_url?.message}
        >
          <Input
            id="pf-portfolio"
            type="url"
            placeholder="https://..."
            error={errors.portfolio_url?.message}
            {...register("portfolio_url")}
          />
        </FormField>
        <FormField
          id="pf-other"
          label="Other link"
          error={errors.other_url?.message}
        >
          <Input
            id="pf-other"
            type="url"
            placeholder="https://..."
            error={errors.other_url?.message}
            {...register("other_url")}
          />
        </FormField>

        {user.role !== "company" && (
        <FormField
          as="legend"
          id="pf-looking"
          label="I'm looking for..."
          required
          error={errors.looking_for?.message}
          className="sm:col-span-2"
        >
          <Controller
            control={control}
            name="looking_for"
            render={({ field }) => (
              <div className="flex flex-wrap gap-x-6">
                {LOOKING_FOR.map((l) => (
                  <Checkbox
                    key={l.value}
                    id={`pf-looking-${l.value}`}
                    label={l.label}
                    checked={field.value.includes(l.value)}
                    onChange={() =>
                      field.onChange(toggle(field.value, l.value))
                    }
                  />
                ))}
              </div>
            )}
          />
        </FormField>
        )}
      </div>

      <div aria-live="polite" className="mt-5 empty:hidden">
        {saved && <Alert tone="success">Profile saved.</Alert>}
        {serverError && <Alert tone="error">{serverError}</Alert>}
      </div>

      <Button
        type="submit"
        className="mt-6"
        loading={isSubmitting}
        disabled={!isDirty}
      >
        Save changes
      </Button>
    </form>
  );
}
