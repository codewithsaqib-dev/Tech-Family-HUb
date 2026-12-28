"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { errorMessage } from "@/lib/api";
import { canAccess, homeForRole, safeNext } from "@/lib/auth";
import { loginSchema, type LoginValues } from "@/lib/validators";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { OAuthButtons } from "@/components/sections/auth/OAuthButtons";
import type { User } from "@/types";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { login, loginCode } = useAuth();
  const [serverError, setServerError] = useState<string | null>(params.get("error"));
  // #48 second step: a ticket from the password step (or from Google/LinkedIn).
  const [ticket, setTicket] = useState<string | null>(params.get("ticket"));
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const go = (user: User) => {
    const next = safeNext(params.get("next"));
    const target =
      next && canAccess(next.split(/[?#]/)[0] ?? next, user.role)
        ? next
        : homeForRole(user.role);
    router.replace(target);
    router.refresh();
  };

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      const res = await login(values);
      if ("ticket" in res) setTicket(res.ticket);
      else go(res);
    } catch (err) {
      setServerError(errorMessage(err));
    }
  };

  if (ticket) {
    return (
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setServerError(null);
          setChecking(true);
          try {
            go(await loginCode(ticket, code));
          } catch (err) {
            setServerError(errorMessage(err));
          } finally {
            setChecking(false);
          }
        }}
        className="glass-card space-y-5 p-6 sm:p-8"
      >
        <div>
          <h2 className="font-heading text-lg font-semibold text-white">Enter your 6-digit code</h2>
          <p className="mt-1 text-sm text-muted">Open your authenticator app. Lost your phone? Use one of your recovery codes.</p>
        </div>
        <FormField id="login-code" label="Code" required>
          <Input id="login-code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} />
        </FormField>
        {serverError && <Alert tone="error">{serverError}</Alert>}
        <Button type="submit" fullWidth loading={checking} disabled={code.trim().length < 6}>Verify and log in</Button>
        <button type="button" className="text-link w-full text-center text-sm" onClick={() => { setTicket(null); setCode(""); setServerError(null); }}>Back to login</button>
      </form>
    );
  }

  return (
    // method="post": if Enter is pressed before the page has loaded its scripts, the browser posts
    // to the page instead of putting the password in the address bar (#1).
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="glass-card space-y-5 p-6 sm:p-8"
    >
      <OAuthButtons next={safeNext(params.get("next"))} />
      <FormField
        id="login-email"
        label="Email"
        required
        error={errors.email?.message}
      >
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register("email")}
        />
      </FormField>
      <FormField
        id="login-password"
        label="Password"
        required
        error={errors.password?.message}
      >
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
      </FormField>

      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-link text-sm">
          Forgot password?
        </Link>
      </div>

      {serverError && <Alert tone="error">{serverError}</Alert>}

      <Button type="submit" fullWidth loading={isSubmitting}>
        Log in
      </Button>

      <p className="text-center text-sm text-muted">
        New here?{" "}
        <Link href="/join" className="text-link">
          Sign up
        </Link>
      </p>
    </form>
  );
}
