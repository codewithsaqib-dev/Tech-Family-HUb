"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, ApiError, errorMessage } from "@/lib/api";
import { FIELDS, OPPORTUNITY_TYPES, POSTER_ROLES } from "@/lib/constants";
import {
  opportunityFormSchema,
  toOpportunityPayload,
  type OpportunityValues,
} from "@/lib/validators";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { FormField } from "@/components/ui/FormField";
import { Honeypot } from "@/components/ui/Honeypot";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Checkbox } from "@/components/ui/Checkbox";
import { JobExtrasFields } from "@/components/sections/companies/JobExtrasFields";
import { TemplatePicker } from "@/components/sections/companies/TemplatePicker";
import type { OwnedOpportunity } from "@/types";

const EMPTY: OpportunityValues = {
  company_name: "",
  contact_person: "",
  contact_email: "",
  contact_phone: "",
  title: "",
  type: "" as OpportunityValues["type"],
  field: "" as OpportunityValues["field"],
  location: "",
  apply_link: "",
  deadline: "",
  description: "",
  website: "",
  work_mode: "onsite",
  salary_min: "",
  salary_max: "",
  salary_negotiable: false,
  hiring_process: "none",
  interview_mode: "online",
  test_id: "",
  is_abroad: false,
  level: "",
  confirm_duplicate: false,
};

type Notice = "login" | "wrong-role" | "pending" | "success" | null;

interface OpportunityFormProps {
  /** Where to come back to after logging in. */
  returnTo?: string;
  onCreated?: (o: OwnedOpportunity) => void;
  /** Edit mode (#22): the post to change. Saving sends it back to the admin for review. */
  initial?: OwnedOpportunity;
  onSaved?: (o: OwnedOpportunity) => void;
  /** Fix List 2 #2: an admin edits someone else's post through the admin API. */
  saveWith?: (payload: ReturnType<typeof toOpportunityPayload>) => Promise<OwnedOpportunity>;
}

function toValues(o: OwnedOpportunity): OpportunityValues {
  return {
    company_name: o.company_name,
    contact_person: o.contact_person,
    contact_email: o.contact_email,
    contact_phone: o.contact_phone ?? "",
    title: o.title,
    type: o.type,
    field: o.field,
    location: o.location,
    apply_link: o.apply_link,
    deadline: o.deadline ?? "",
    description: o.description,
    website: "",
    work_mode: o.work_mode ?? "onsite",
    salary_min: o.salary_min != null ? String(o.salary_min) : "",
    salary_max: o.salary_max != null ? String(o.salary_max) : "",
    salary_negotiable: o.salary_negotiable ?? false,
    hiring_process: o.hiring_process ?? "none",
    interview_mode: o.interview_mode ?? "online",
    test_id: o.test_id ?? "",
    is_abroad: o.is_abroad ?? false,
    level: o.level ?? "",
    confirm_duplicate: false,
  };
}

export function OpportunityForm({
  returnTo = "/for-companies#submit",
  onCreated,
  initial,
  onSaved,
  saveWith,
}: OpportunityFormProps) {
  const { user, loading: authLoading } = useAuth();
  const editing = initial !== undefined;
  const [notice, setNotice] = useState<Notice>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    getValues,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<OpportunityValues>({
    resolver: zodResolver(opportunityFormSchema),
    defaultValues: initial ? toValues(initial) : EMPTY,
  });

  // Prefill contact details from the signed-in company account.
  useEffect(() => {
    if (editing || !user || !POSTER_ROLES.includes(user.role)) return;
    const prefill: Partial<OpportunityValues> = {
      company_name: user.profile?.institution ?? "",
      contact_person: user.full_name,
      contact_email: user.email,
    };
    for (const [key, value] of Object.entries(prefill) as Array<
      [keyof OpportunityValues, string]
    >) {
      if (!getValues(key) && value) setValue(key, value);
    }
  }, [editing, user, getValues, setValue]);

  const onSubmit = async (values: OpportunityValues) => {
    setServerError(null);
    if (saveWith && initial) {
      try {
        onSaved?.(await saveWith(toOpportunityPayload(values)));
      } catch (err) {
        setServerError(errorMessage(err));
      }
      return;
    }
    if (!user) return setNotice("login");
    if (!POSTER_ROLES.includes(user.role)) return setNotice("wrong-role");
    if (user.status !== "active") return setNotice("pending");

    try {
      if (initial) {
        const saved = await api.opportunities.updateMine(
          initial.id,
          toOpportunityPayload(values),
        );
        onSaved?.(saved);
        return;
      }
      const created = await api.opportunities.create(
        toOpportunityPayload(values),
      );
      setNotice("success");
      reset({
        ...EMPTY,
        company_name: values.company_name,
        contact_person: values.contact_person,
        contact_email: values.contact_email,
      });
      onCreated?.(created);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setDuplicate(true);
      if (err instanceof ApiError) {
        for (const [field, msg] of Object.entries(err.fieldErrors)) {
          if (field in EMPTY)
            setError(field as keyof OpportunityValues, { message: msg });
        }
      }
      setServerError(errorMessage(err));
    }
  };

  const loginHref = `/login?next=${encodeURIComponent(returnTo)}`;
  // #6: say up front who can post, before anyone fills the whole form.
  const upfront: Notice =
    authLoading || editing || notice
      ? null
      : !user
        ? "login"
        : !POSTER_ROLES.includes(user.role)
          ? "wrong-role"
          : user.status !== "active"
            ? "pending"
            : null;

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="relative"
      aria-describedby="opp-form-note"
    >
      <Honeypot registration={register("website")} idPrefix="opp" />

      {upfront === "login" && (
        <Alert tone="info" className="mb-6">
          <p>
            <strong className="text-white">
              Log in with a company account to post.
            </strong>{" "}
            Only verified companies and clients can post, so every job here is
            real.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <ButtonLink href={loginHref} size="sm">
              Log in
            </ButtonLink>
            <ButtonLink href="/join?role=company" size="sm" variant="outline">
              Register as a company
            </ButtonLink>
          </div>
        </Alert>
      )}
      {upfront === "wrong-role" && (
        <Alert tone="info" className="mb-6">
          You are logged in as a member. Only company and client accounts can
          post opportunities.
        </Alert>
      )}
      {upfront === "pending" && (
        <Alert tone="info" className="mb-6">
          Your company account is awaiting admin approval. You can post as soon
          as it is approved.
        </Alert>
      )}

      <div className="grid gap-x-4 gap-y-5 md:grid-cols-2 lg:grid-cols-3">
        <FormField
          id="opp-company"
          label="Company name"
          required
          error={errors.company_name?.message}
        >
          <Input
            id="opp-company"
            placeholder="[COMPANY NAME]"
            autoComplete="organization"
            error={errors.company_name?.message}
            {...register("company_name")}
          />
        </FormField>
        <FormField
          id="opp-contact"
          label="Contact person"
          required
          error={errors.contact_person?.message}
        >
          <Input
            id="opp-contact"
            placeholder="Full name"
            autoComplete="name"
            error={errors.contact_person?.message}
            {...register("contact_person")}
          />
        </FormField>
        <FormField
          id="opp-email"
          label="Email"
          required
          error={errors.contact_email?.message}
        >
          <Input
            id="opp-email"
            type="email"
            placeholder="hr@company.com"
            autoComplete="email"
            error={errors.contact_email?.message}
            {...register("contact_email")}
          />
        </FormField>

        <FormField
          id="opp-phone"
          label="Phone"
          error={errors.contact_phone?.message}
        >
          <Input
            id="opp-phone"
            type="tel"
            placeholder="03XX XXXXXXX"
            autoComplete="tel"
            error={errors.contact_phone?.message}
            {...register("contact_phone")}
          />
        </FormField>
        <FormField
          id="opp-title"
          label="Opportunity title"
          required
          error={errors.title?.message}
        >
          <Input
            id="opp-title"
            placeholder="e.g. Junior React Developer"
            error={errors.title?.message}
            {...register("title")}
          />
        </FormField>
        <FormField
          id="opp-type"
          label="Type"
          required
          error={errors.type?.message}
        >
          <Select
            id="opp-type"
            placeholder="Select"
            options={OPPORTUNITY_TYPES}
            error={errors.type?.message}
            {...register("type")}
          />
        </FormField>

        <FormField
          id="opp-field"
          label="Field"
          required
          error={errors.field?.message}
        >
          <Select
            id="opp-field"
            placeholder="Select a field"
            options={FIELDS}
            error={errors.field?.message}
            {...register("field")}
          />
        </FormField>
        <FormField
          id="opp-location"
          label="Location / Remote"
          required
          error={errors.location?.message}
          hint='Write "Remote" for remote roles.'
        >
          <Input
            id="opp-location"
            placeholder="e.g. Lahore or Remote"
            error={errors.location?.message}
            {...register("location")}
          />
        </FormField>
        <FormField
          id="opp-apply"
          label="Apply link or email"
          required
          error={errors.apply_link?.message}
        >
          <Input
            id="opp-apply"
            placeholder="https:// or careers@company.com"
            error={errors.apply_link?.message}
            {...register("apply_link")}
          />
        </FormField>

        <FormField
          id="opp-deadline"
          label="Deadline"
          error={errors.deadline?.message}
        >
          <Input
            id="opp-deadline"
            type="date"
            error={errors.deadline?.message}
            {...register("deadline")}
          />
        </FormField>

        <JobExtrasFields register={register} errors={errors} watch={watch} />

        <div className="md:col-span-2 lg:col-span-3">
          <TemplatePicker
            onPick={(text) => {
              if (getValues("description").trim() && !window.confirm("Replace the description with this template?")) return;
              setValue("description", text, { shouldValidate: false });
            }}
          />
        </div>

        <FormField
          id="opp-description"
          label="Description"
          required
          error={errors.description?.message}
          className="md:col-span-2 lg:col-span-3"
        >
          <Textarea
            id="opp-description"
            rows={4}
            placeholder="Responsibilities, skills needed, salary or stipend (if any)"
            error={errors.description?.message}
            {...register("description")}
          />
        </FormField>
      </div>

      <div aria-live="polite" className="mt-5 space-y-3 empty:hidden">
        {notice === "login" && (
          <Alert tone="info">
            <p>
              Log in or register as a company to submit. Your post is reviewed
              before it goes live.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink href={loginHref} size="sm">
                Log in
              </ButtonLink>
              <ButtonLink href="/join?role=company" size="sm" variant="outline">
                Register as a company
              </ButtonLink>
            </div>
          </Alert>
        )}
        {notice === "wrong-role" && (
          <Alert tone="error">
            Only company and client accounts can post opportunities.
          </Alert>
        )}
        {notice === "pending" && (
          <Alert tone="info">
            Your company account is awaiting admin approval. You can post as
            soon as it is approved.
          </Alert>
        )}
        {notice === "success" && (
          <Alert tone="success">
            Submitted! Our team will verify and publish it within 24-48 hours.
          </Alert>
        )}
        {serverError && <Alert tone="error">{serverError}</Alert>}
        {duplicate && (
          <Checkbox
            id="opp-confirm-dup"
            label="This is a different opening. Post anyway."
            {...register("confirm_duplicate")}
          />
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <Button type="submit" loading={isSubmitting}>
          {editing ? "Save and send for review" : "Submit Opportunity"}
        </Button>
        <p id="opp-form-note" className="text-sm text-muted">
          {editing
            ? "Saved changes go back to our team for review before they are public again."
            : "Our team will verify and publish within 24-48 hours."}
        </p>
      </div>
    </form>
  );
}
