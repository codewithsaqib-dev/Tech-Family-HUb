"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ApiError, errorMessage } from "@/lib/api";
import { homeForRole } from "@/lib/auth";
import { securityApi } from "@/lib/endpoints/security";
import { EXPERIENCE_LEVELS, FIELDS, LOOKING_FOR, SITE } from "@/lib/constants";
import { signupOption } from "@/lib/signup";
import {
  registerSchema,
  toRegisterPayload,
  type RegisterValues,
} from "@/lib/validators";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Chip } from "@/components/ui/Chip";
import { FormField } from "@/components/ui/FormField";
import { Honeypot } from "@/components/ui/Honeypot";
import { Input } from "@/components/ui/Input";
import { IconTile } from "@/components/ui/IconTile";
import { Radio } from "@/components/ui/Radio";
import type { SignupRole } from "@/types";

function defaults(role: SignupRole): RegisterValues {
  return {
    full_name: "",
    email: "",
    password: "",
    confirm_password: "",
    whatsapp: "",
    phone: "",
    city: "",
    institution: "",
    role,
    fields: [],
    level: "" as RegisterValues["level"],
    linkedin_url: "",
    github_url: "",
    portfolio_url: "",
    other_url: "",
    looking_for: [],
    agree: false,
    website: "",
  };
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value];
}

/** Sign-up step 2 (#26): the role is already chosen, and the form fits it. */
/** Placeholder that satisfies the password rules in Google/LinkedIn mode; never sent. */
const OAUTH_DUMMY = "oauth-only-0";

export function RegisterForm({ role, oauth }: { role: SignupRole; oauth?: string | null }) {
  const router = useRouter();
  const option = signupOption(role);
  const { register: registerAccount, setUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [via, setVia] = useState<{ email: string; full_name: string; provider: string } | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
    setValue,
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: oauth ? { ...defaults(role), password: OAUTH_DUMMY, confirm_password: OAUTH_DUMMY } : defaults(role),
  });

  useEffect(() => {
    if (!oauth) return;
    securityApi.oauthSignup(oauth).then((r) => {
      setVia(r);
      setValue("email", r.email);
      setValue("full_name", r.full_name);
    }).catch((e) => setServerError(errorMessage(e)));
  }, [oauth, setValue]);

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    try {
      let ref: string | null = null;
      try {
        ref = new URLSearchParams(window.location.search).get("ref") ?? window.sessionStorage.getItem("thf_ref");
      } catch {
        ref = null;
      }
      const payload = { ...toRegisterPayload(values), ref: ref?.slice(0, 40) ?? null };
      let user;
      if (oauth) {
        const { email: _e, password: _p, ...rest } = payload;
        void _e; void _p;
        user = (await securityApi.oauthComplete({ ...rest, token: oauth })).user;
        setUser(user);
      } else {
        user = await registerAccount(payload);
      }
      router.replace(homeForRole(user.role));
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        for (const [field, msg] of Object.entries(err.fieldErrors)) {
          if (field in defaults(role))
            setError(field as keyof RegisterValues, { message: msg });
        }
      }
      setServerError(errorMessage(err));
    }
  };

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="glass-card relative p-5 sm:p-7"
    >
      <Honeypot registration={register("website")} idPrefix="join" />
      <input type="hidden" {...register("role")} />

      <div className="mb-6 flex items-center gap-3 rounded-tile border border-line bg-white/[0.03] p-3">
        <IconTile icon={option.icon} />
        <p className="flex-1 text-sm text-ink">
          Signing up as <strong className="text-white">{option.title}</strong>
        </p>
        <Link href={oauth ? `/join?oauth=${encodeURIComponent(oauth)}` : "/join"} className="text-link text-sm">
          Change
        </Link>
      </div>
      {via && (
        <p className="mb-5 text-sm text-ink">
          Signing up with your <span className="capitalize">{via.provider}</span> account (<strong className="text-white">{via.email}</strong>). No password needed.
        </p>
      )}

      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <FormField
          id="join-name"
          label="Full Name"
          required
          error={errors.full_name?.message}
        >
          <Input
            id="join-name"
            placeholder="Your full name"
            autoComplete="name"
            error={errors.full_name?.message}
            {...register("full_name")}
          />
        </FormField>
        <FormField
          id="join-email"
          label="Email"
          required
          error={errors.email?.message}
        >
          <Input
            id="join-email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            readOnly={Boolean(oauth)}
            error={errors.email?.message}
            {...register("email")}
          />
        </FormField>

        {!oauth && (<>
        <FormField
          id="join-password"
          label="Password"
          required
          error={errors.password?.message}
          hint="8+ characters with letters and a number."
        >
          <Input
            id="join-password"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register("password")}
          />
        </FormField>
        <FormField
          id="join-confirm"
          label="Confirm Password"
          required
          error={errors.confirm_password?.message}
        >
          <Input
            id="join-confirm"
            type="password"
            autoComplete="new-password"
            error={errors.confirm_password?.message}
            {...register("confirm_password")}
          />
        </FormField>
        </>)}

        <FormField
          id="join-whatsapp"
          label="WhatsApp Number"
          required
          error={errors.whatsapp?.message}
        >
          <Input
            id="join-whatsapp"
            type="tel"
            placeholder="03XX XXXXXXX"
            autoComplete="tel"
            error={errors.whatsapp?.message}
            {...register("whatsapp")}
          />
        </FormField>
        {/* Fix List 2 #15: a separate phone number (often different from WhatsApp). */}
        <FormField
          id="join-phone"
          label="Phone Number"
          required
          hint="For calls. Can be the same as WhatsApp."
          error={errors.phone?.message}
        >
          <Input
            id="join-phone"
            type="tel"
            placeholder="03XX XXXXXXX"
            autoComplete="tel-national"
            error={errors.phone?.message}
            {...register("phone")}
          />
        </FormField>
        <FormField
          id="join-city"
          label="City"
          required
          error={errors.city?.message}
        >
          <Input
            id="join-city"
            placeholder="e.g. Mingora"
            autoComplete="address-level2"
            error={errors.city?.message}
            {...register("city")}
          />
        </FormField>

        <FormField
          id="join-institution"
          label={option.institutionLabel}
          required={option.institutionRequired}
          error={errors.institution?.message}
          className="sm:col-span-2"
        >
          <Input
            id="join-institution"
            placeholder={option.institutionPlaceholder}
            autoComplete="organization"
            error={errors.institution?.message}
            {...register("institution")}
          />
        </FormField>

        <FormField
          as="legend"
          id="join-fields"
          label={
            <>
              {option.fieldsLabel}{" "}
              <span className="font-normal text-muted">
                (choose one or more)
              </span>
            </>
          }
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

        {/* Fix List 2 #15: companies and clients choose the level on each job instead. */}
        {option.levelLabel && (
          <FormField
            as="legend"
            id="join-level"
            label={option.levelLabel}
            required
            error={errors.level?.message}
            className="sm:col-span-2"
          >
            <div className="flex flex-wrap gap-x-6">
              {EXPERIENCE_LEVELS.map((l) => (
                <Radio
                  key={l.value}
                  id={`join-level-${l.value}`}
                  value={l.value}
                  label={l.label}
                  {...register("level")}
                />
              ))}
            </div>
          </FormField>
        )}

        <FormField
          id="join-linkedin"
          label="LinkedIn URL"
          error={errors.linkedin_url?.message}
        >
          <Input
            id="join-linkedin"
            type="url"
            placeholder="https://linkedin.com/in/..."
            error={errors.linkedin_url?.message}
            {...register("linkedin_url")}
          />
        </FormField>
        <FormField
          id="join-github"
          label="GitHub URL"
          error={errors.github_url?.message}
        >
          <Input
            id="join-github"
            type="url"
            placeholder="https://github.com/..."
            error={errors.github_url?.message}
            {...register("github_url")}
          />
        </FormField>
        <FormField
          id="join-portfolio"
          label="Portfolio URL"
          error={errors.portfolio_url?.message}
        >
          <Input
            id="join-portfolio"
            type="url"
            placeholder="https://..."
            error={errors.portfolio_url?.message}
            {...register("portfolio_url")}
          />
        </FormField>
        <FormField
          id="join-other"
          label="Other link"
          error={errors.other_url?.message}
        >
          <Input
            id="join-other"
            type="url"
            placeholder="https://..."
            error={errors.other_url?.message}
            {...register("other_url")}
          />
        </FormField>
        <p className="-mt-2 text-xs text-muted sm:col-span-2">
          At least one link is required.
        </p>

        {/* Fix List 2 #15: not asked of companies, which are there to hire. */}
        {option.askLookingFor && (
        <FormField
          as="legend"
          id="join-looking"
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
                    id={`join-looking-${l.value}`}
                    label={l.label}
                    checked={field.value.includes(l.value)}
                    onChange={() =>
                      field.onChange(toggle(field.value, l.value))
                    }
                    onBlur={field.onBlur}
                  />
                ))}
              </div>
            )}
          />
        </FormField>
        )}

        <div className="sm:col-span-2">
          <Checkbox
            id="join-agree"
            aria-invalid={errors.agree ? true : undefined}
            aria-describedby={errors.agree ? "join-agree-error" : undefined}
            label={
              <>
                I am {SITE.minimumAge} or older and agree to the{" "}
                <Link href="/terms" className="text-link" target="_blank">
                  terms
                </Link>
                ,{" "}
                <Link href="/guidelines" className="text-link" target="_blank">
                  community guidelines
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-link" target="_blank">
                  privacy policy
                </Link>
              </>
            }
            {...register("agree")}
          />
          {errors.agree && (
            <p id="join-agree-error" role="alert" className="field-error">
              {errors.agree.message}
            </p>
          )}
        </div>
      </div>

      {serverError && (
        <Alert tone="error" className="mt-5">
          {serverError}
        </Alert>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <Button type="submit" size="lg" loading={isSubmitting}>
          Create account
        </Button>
        <p className="text-sm text-muted">
          Already a member?{" "}
          <Link href="/login" className="text-link">
            Log in
          </Link>
        </p>
      </div>
    </form>
  );
}
