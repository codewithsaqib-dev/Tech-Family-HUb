"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Flag, ShieldAlert } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { featuresApi } from "@/lib/endpoints/fixlist2";
import { cn } from "@/lib/cn";
import { useAuth } from "@/hooks/useAuth";
import type { ScamResult } from "@/types/fixlist2";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

const LOOK = {
  risky: { icon: ShieldAlert, box: "border-danger/50 bg-danger/10", text: "text-danger" },
  careful: { icon: AlertTriangle, box: "border-sunset/50 bg-sunset/10", text: "text-sunset" },
  clean: { icon: CheckCircle2, box: "border-success/50 bg-success/10", text: "text-success" },
} as const;

/** Fix List 2 #21: paste a job message or link from WhatsApp, Facebook or email; the site says whether it looks
 *  like a scam, why, and what to do next, with a button to report it. Advice, not a guarantee. */
export function ScamChecker() {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [result, setResult] = useState<ScamResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState<string | null>(null);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setReported(null);
    setBusy(true);
    try {
      setResult(await featuresApi.scamCheck(text, link.trim() || null));
    } catch (err) {
      setResult(null);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const report = async () => {
    const note = window.prompt("Where did you get it? (optional, e.g. 'WhatsApp group, 12 Dec')") ?? "";
    setBusy(true);
    try {
      setReported((await featuresApi.scamReport(text, link.trim() || null, note)).message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const look = result ? LOOK[result.verdict] : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <Card as="section" aria-labelledby="scam-form-title">
        <h2 id="scam-form-title" className="font-heading text-lg font-semibold text-white">Paste the job message</h2>
        <form noValidate onSubmit={check} className="mt-4 space-y-4">
          <FormField id="scam-text" label="The message, post or email" hint="Copy the whole text you received.">
            <Textarea id="scam-text" rows={9} value={text} maxLength={6000} onChange={(e) => setText(e.target.value)}
              placeholder="e.g. Urgent hiring! Data entry job, earn Rs 3000 daily. Registration fee Rs 1000..." />
          </FormField>
          <FormField id="scam-link" label="Link (optional)" hint="The link they asked you to open or apply at.">
            <Input id="scam-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
          </FormField>
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" loading={busy}>Check it</Button>
        </form>
      </Card>

      <section aria-live="polite" aria-label="Result">
        {!result ? (
          <Card className="h-full">
            <h2 className="font-heading text-lg font-semibold text-white">What we check</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink">
              <li>Asking for a registration, security or training fee, or &quot;pay to apply&quot;</li>
              <li>A Gmail or Yahoo address instead of a company one</li>
              <li>No company name, website or company email</li>
              <li>A salary or daily earning that is too good to be true</li>
              <li>Pressure to answer within hours</li>
              <li>A hidden link, or a link that does not match the company</li>
              <li>Asking for your CNIC copy, bank details, codes or passwords</li>
            </ul>
            <p className="mt-4 text-sm text-muted">
              More tips: <Link href="/stay-safe" className="text-link">Stay safe from scams</Link>
            </p>
          </Card>
        ) : (
          <div className={cn("rounded-card border p-5 sm:p-6", look!.box)}>
            <p className={cn("flex items-center gap-2 font-heading text-xl font-bold", look!.text)}>
              {(() => {
                const I = look!.icon;
                return <I aria-hidden="true" className="h-6 w-6" />;
              })()}
              {result.headline}
            </p>
            {result.signs.length > 0 && (
              <ul className="mt-4 space-y-3">
                {result.signs.map((s) => (
                  <li key={s.title} className="rounded-tile border border-line bg-midnight/40 p-3">
                    <p className="text-sm font-semibold text-white">
                      {s.title}
                      <span className={cn("ms-2 badge", s.level === "high" ? "badge-danger" : s.level === "medium" ? "badge-verified" : "badge-blue")}>
                        {s.level === "high" ? "Serious" : s.level === "medium" ? "Warning" : "Note"}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-ink">{s.detail}</p>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-5 font-heading text-base font-semibold text-white">What to do next</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
              {result.advice.map((a) => <li key={a}>{a}</li>)}
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {user ? (
                <Button variant="danger" size="sm" onClick={() => void report()} loading={busy} disabled={Boolean(reported)}>
                  <Flag aria-hidden="true" className="h-4 w-4" /> Report it to our team
                </Button>
              ) : (
                <Link href="/login?next=/scam-check" className="btn btn-outline btn-sm">Log in to report it</Link>
              )}
              <Link href="/opportunities" className="btn btn-ghost btn-sm">See verified jobs</Link>
            </div>
            {reported && <Alert tone="success" className="mt-3">{reported}</Alert>}
            <p className="mt-5 text-xs text-muted">{result.disclaimer}</p>
          </div>
        )}
      </section>
    </div>
  );
}
