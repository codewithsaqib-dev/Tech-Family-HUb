"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, errorMessage } from "@/lib/api";
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from "@/lib/validators";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Honeypot } from "@/components/ui/Honeypot";
import { Input } from "@/components/ui/Input";

export function ForgotPasswordForm() {
  const [done, setDone] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "", website: "" },
  });

  const onSubmit = async (values: ForgotPasswordValues) => {
    setServerError(null);
    try {
      const res = await api.auth.forgotPassword({
        email: values.email,
        website: values.website ?? "",
      });
      setDone(res.message);
    } catch (err) {
      setServerError(errorMessage(err));
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="glass-card relative space-y-5 p-6 sm:p-8"
    >
      <Honeypot registration={register("website")} idPrefix="forgot" />
      <FormField
        id="forgot-email"
        label="Email"
        required
        error={errors.email?.message}
      >
        <Input
          id="forgot-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register("email")}
        />
      </FormField>

      <div aria-live="polite" className="empty:hidden">
        {done && <Alert tone="success">{done}</Alert>}
        {serverError && <Alert tone="error">{serverError}</Alert>}
      </div>

      <Button type="submit" fullWidth loading={isSubmitting}>
        Send reset link
      </Button>

      <p className="text-center text-sm text-muted">
        Remembered it?{" "}
        <Link href="/login" className="text-link">
          Back to log in
        </Link>
      </p>
    </form>
  );
}
