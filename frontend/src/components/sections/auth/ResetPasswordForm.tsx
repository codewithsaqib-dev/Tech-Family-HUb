"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, errorMessage } from "@/lib/api";
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from "@/lib/validators";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";

/** #29: the page the emailed reset link opens. The link works once. */
export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm_password: "" },
  });

  if (!token) {
    return (
      <div className="glass-card space-y-4 p-6 sm:p-8">
        <Alert tone="error">
          This reset link is incomplete. Open the link from your email again, or
          request a new one.
        </Alert>
        <ButtonLink href="/forgot-password" fullWidth>
          Request a new link
        </ButtonLink>
      </div>
    );
  }

  const onSubmit = async (values: ResetPasswordValues) => {
    setServerError(null);
    try {
      const res = await api.auth.resetPassword({
        token,
        password: values.password,
      });
      setDone(res.message);
    } catch (err) {
      setServerError(errorMessage(err));
    }
  };

  if (done) {
    return (
      <div className="glass-card space-y-4 p-6 sm:p-8">
        <Alert tone="success">{done}</Alert>
        <ButtonLink href="/login" fullWidth>
          Log in
        </ButtonLink>
      </div>
    );
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="glass-card space-y-5 p-6 sm:p-8"
    >
      <FormField
        id="reset-password"
        label="New password"
        required
        error={errors.password?.message}
        hint="8+ characters with letters and a number."
      >
        <Input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register("password")}
        />
      </FormField>
      <FormField
        id="reset-confirm"
        label="Confirm new password"
        required
        error={errors.confirm_password?.message}
      >
        <Input
          id="reset-confirm"
          type="password"
          autoComplete="new-password"
          error={errors.confirm_password?.message}
          {...register("confirm_password")}
        />
      </FormField>

      {serverError && (
        <Alert tone="error">
          {serverError}{" "}
          <Link href="/forgot-password" className="text-link">
            Request a new link
          </Link>
        </Alert>
      )}

      <Button type="submit" fullWidth loading={isSubmitting}>
        Set new password
      </Button>
    </form>
  );
}
