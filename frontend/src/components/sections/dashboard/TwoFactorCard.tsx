"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { securityApi } from "@/lib/endpoints/security";
import { downloadText } from "@/lib/format";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { QrImage } from "@/components/sections/events/QrImage";

/** #48 two-factor login: scan a QR code with an authenticator app, then type the 6-digit code. */
export function TwoFactorCard({ forced }: { forced?: boolean }) {
  const { user, refreshUser } = useAuth();
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"idle" | "disable" | "regen">("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const on = Boolean(user.two_factor_enabled);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <Card as="section" id="two-factor" aria-labelledby="tfa-title" className="scroll-mt-24">
      <div className="flex items-start gap-3">
        <ShieldCheck aria-hidden="true" className={on ? "h-6 w-6 text-emerald-400" : "h-6 w-6 text-muted"} />
        <div className="flex-1">
          <h2 id="tfa-title" className="font-heading text-lg font-semibold text-white">Two-factor login {on ? "is on" : ""}</h2>
          <p className="mt-1 text-sm text-muted">
            {on ? "Each login asks for a 6-digit code from your phone." : "Add a 6-digit code from an app like Google Authenticator or Microsoft Authenticator to every login."}
            {user.two_factor_required && " Required for admin and company accounts."}
          </p>
        </div>
      </div>
      {error && <Alert tone="error" className="mt-4">{error}</Alert>}

      {codes && (
        <div className="mt-5 rounded-tile border border-amber-500/40 p-4">
          <p className="text-sm text-white">Save these recovery codes somewhere safe. Each one works once if you lose your phone. They will not be shown again.</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm text-ink sm:grid-cols-4">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="outline" onClick={() => downloadText("tech-family-hub-recovery-codes.txt", codes.join("\n"), "text/plain")}>Download</Button>
            <Button size="sm" onClick={() => setCodes(null)}>I saved them</Button>
          </div>
        </div>
      )}

      {!on && !setup && !codes && (
        <Button className="mt-5" loading={busy} onClick={() => run(async () => setSetup(await securityApi.setup()))}>Turn on two-factor login</Button>
      )}

      {!on && setup && (
        <div className="mt-5 grid gap-6 md:grid-cols-[auto_1fr]">
          <div className="rounded-tile bg-snow p-2"><QrImage value={setup.uri} label="QR code for your authenticator app" size={170} /></div>
          <div className="space-y-4">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink">
              <li>Open your authenticator app and add an account.</li>
              <li>Scan this QR code, or type this key: <code className="break-all text-white">{setup.secret}</code></li>
              <li>Type the 6-digit code the app shows.</li>
            </ol>
            <FormField id="tfa-code" label="6-digit code" required>
              <Input id="tfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
            </FormField>
            <Button loading={busy} disabled={code.trim().length < 6} onClick={() => run(async () => {
              const r = await securityApi.enable(code);
              setCodes(r.recovery_codes); setSetup(null); setCode("");
              await refreshUser();
            })}>Confirm and turn on</Button>
          </div>
        </div>
      )}

      {on && !forced && !codes && (
        mode === "idle" ? (
          <div className="mt-5 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setMode("regen")}>New recovery codes</Button>
            {!user.two_factor_required && <Button size="sm" variant="ghost" onClick={() => setMode("disable")}>Turn off</Button>}
          </div>
        ) : (
          <div className="mt-5 grid max-w-xl gap-4 sm:grid-cols-2">
            {mode === "disable" && !user.oauth_only && (
              <FormField id="tfa-pw" label="Your password" required><Input id="tfa-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></FormField>
            )}
            <FormField id="tfa-c2" label="Code from your app" required><Input id="tfa-c2" inputMode="numeric" autoComplete="one-time-code" maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} /></FormField>
            <div className="flex gap-2 sm:col-span-2">
              <Button loading={busy} onClick={() => run(async () => {
                if (mode === "disable") { await securityApi.disable(password, code); await refreshUser(); }
                else setCodes((await securityApi.recoveryCodes(code)).recovery_codes);
                setMode("idle"); setCode(""); setPassword("");
              })}>{mode === "disable" ? "Turn off two-factor login" : "Make new codes"}</Button>
              <Button variant="ghost" onClick={() => { setMode("idle"); setCode(""); }}>Cancel</Button>
            </div>
          </div>
        )
      )}
    </Card>
  );
}
