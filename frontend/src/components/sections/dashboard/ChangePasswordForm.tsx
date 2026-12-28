"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, errorMessage } from "@/lib/api";
import {
  changePasswordSchema,
  type ChangePasswordValues,
} from "@/lib/validators";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";

/** #28: change password. Other devices are logged out; this one stays signed in. */
export function ChangePasswordForm() {
  const { user, refreshUser } = useAuth();
  // #41 Google/LinkedIn accounts set their first password without a current one.
  const noPassword = Boolean(user?.oauth_only);
  const [done, setDone] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: noPassword ? "-" : "",
      new_password: "",
      confirm_password: "",
    },
  });

  const onSubmit = async (v: ChangePasswordValues) => {
    setServerError(null);
    setDone(null);
    try {
      const res = await api.users.changePassword({
        current_password: noPassword ? "" : v.current_password,
        new_password: v.new_password,
      });
      setDone(res.message);
      reset();
      if (noPassword) void refreshUser();
    } catch (err) {
      setServerError(errorMessage(err));
    }
  };

  return (
    <Card as="section" aria-labelledby="password-title">
      <h2
        id="password-title"
        className="font-heading text-lg font-semibold text-white"
      >
        {noPassword ? "Set a password" : "Change password"}
      </h2>
      <p className="mt-1 text-sm text-muted">
        After the change, every other device is logged out.
      </p>
      <form
        method="post"
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="mt-5 grid gap-x-4 gap-y-5 md:grid-cols-3"
      >
        {!noPassword && <FormField
          id="pw-current"
          label="Current password"
          required
          error={errors.current_password?.message}
        >
          <Input
            id="pw-current"
            type="password"
            autoComplete="current-password"
            error={errors.current_password?.message}
            {...register("current_password")}
          />
        </FormField>}
        <FormField
          id="pw-new"
          label="New password"
          required
          error={errors.new_password?.message}
          hint="8+ characters with letters and a number."
        >
          <Input
            id="pw-new"
            type="password"
            autoComplete="new-password"
            error={errors.new_password?.message}
            {...register("new_password")}
          />
        </FormField>
        <FormField
          id="pw-confirm"
          label="Confirm new password"
          required
          error={errors.confirm_password?.message}
        >
          <Input
            id="pw-confirm"
            type="password"
            autoComplete="new-password"
            error={errors.confirm_password?.message}
            {...register("confirm_password")}
          />
        </FormField>
        <div aria-live="polite" className="md:col-span-3 empty:hidden">
          {done && <Alert tone="success">{done}</Alert>}
          {serverError && <Alert tone="error">{serverError}</Alert>}
        </div>
        <div className="md:col-span-3">
          <Button type="submit" loading={isSubmitting}>
            Change password
          </Button>
        </div>
      </form>
    </Card>
  );
}
