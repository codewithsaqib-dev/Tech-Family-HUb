"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Fix List 2 #4: change the login email. The current password is needed; other devices are logged out.
 *  When email sending is switched on, a confirmation link to the new address is added to this step. */
export function ChangeEmailCard() {
  const { user, refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDone(null);
    const next = email.trim().toLowerCase();
    if (!EMAIL_RE.test(next)) return setError("Enter a valid email address.");
    if (!password) return setError("Enter your current password.");
    setBusy(true);
    try {
      const u = await api.users.changeEmail({ new_email: next, password });
      setDone(`Your login email is now ${u.email}. Other devices have been logged out.`);
      setEmail("");
      setPassword("");
      await refreshUser();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card as="section" aria-labelledby="email-title">
      <div className="flex items-start gap-3">
        <Mail aria-hidden="true" className="h-6 w-6 text-electric" />
        <div className="flex-1">
          <h2 id="email-title" className="font-heading text-lg font-semibold text-white">Email address</h2>
          <p className="mt-1 text-sm text-muted">
            You log in with <span className="text-ink">{user.email}</span>. Change it here; you will use the new email from
            your next login.
          </p>
        </div>
      </div>
      {user.oauth_only ? (
        <Alert tone="info" className="mt-4">This account uses Google or LinkedIn. Set a password below first, then you can change the email.</Alert>
      ) : (
        <form noValidate onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <FormField id="new-email" label="New email" required>
            <Input id="new-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          <FormField id="email-password" label="Current password" required>
            <Input id="email-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>
          {error && <Alert tone="error" className="sm:col-span-2">{error}</Alert>}
          {done && <Alert tone="success" className="sm:col-span-2">{done}</Alert>}
          <div className="sm:col-span-2">
            <Button type="submit" loading={busy}>Change email</Button>
          </div>
        </form>
      )}
    </Card>
  );
}
