"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Lightbulb, Upload } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { featuresApi } from "@/lib/endpoints/fixlist2";
import { filesApi } from "@/lib/endpoints/career";
import { cn } from "@/lib/cn";
import type { CvReview as Review } from "@/types/fixlist2";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const LEVEL = {
  fix: { label: "Fix", icon: AlertCircle, cls: "text-danger" },
  improve: { label: "Improve", icon: Lightbulb, cls: "text-sunset" },
  good: { label: "Good", icon: CheckCircle2, cls: "text-success" },
} as const;

/** Fix List 2 #22: suggestions for the CV built on the site, or for an uploaded CV (PDF or Word). Free rule-based
 *  checks; the profile-strength checklist is shown too, so the advice matches the bar. */
export function CvReview() {
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState<"profile" | "file" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (which: "profile" | "file", file?: File) => {
    setBusy(which);
    setError(null);
    try {
      let id: string | null = null;
      if (file) id = (await filesApi.upload("cv", file)).id;
      setReview(await featuresApi.cvReview(id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const order = { fix: 0, improve: 1, good: 2 } as const;
  const tips = review ? [...review.tips].sort((a, b) => order[a.level] - order[b.level]) : [];

  return (
    <div className="space-y-6">
      <Card className="grid gap-4 md:grid-cols-2">
        <div>
          <h2 className="font-heading text-base font-semibold text-white">The CV built on this website</h2>
          <p className="mt-1 text-sm text-muted">We read your Career profile, the same one the Resume builder uses.</p>
          <Button className="mt-3" loading={busy === "profile"} onClick={() => void run("profile")}>Review my site CV</Button>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-white">Your own CV file</h2>
          <p className="mt-1 text-sm text-muted">PDF or Word (DOCX), up to 5 MB. Scanned pictures cannot be read.</p>
          <label className={cn("btn btn-outline mt-3 cursor-pointer", busy === "file" && "pointer-events-none opacity-60")}>
            <Upload aria-hidden="true" className="h-4 w-4" />
            {busy === "file" ? "Reading..." : "Upload and review"}
            <input
              type="file"
              className="sr-only"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void run("file", f);
              }}
            />
          </label>
        </div>
      </Card>

      {error && <Alert tone="error">{error}</Alert>}

      {review && (
        <Card as="section" aria-labelledby="cv-result-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="cv-result-title" className="font-heading text-lg font-semibold text-white">
                {review.source === "file" ? "Your CV file" : "Your site CV"}: {review.score}/100
              </h2>
              <p className="text-xs text-muted">{review.words} words read</p>
            </div>
            <Link href="/dashboard/career/resume" className="btn btn-ghost btn-sm">Open the Resume builder</Link>
          </div>
          <progress className="progress mt-3" max={100} value={review.score} aria-label={`CV score ${review.score} of 100`} />
          <ul className="mt-5 space-y-2">
            {tips.map((t, i) => {
              const L = LEVEL[t.level];
              return (
                <li key={i} className="flex items-start gap-3 rounded-tile border border-line p-3">
                  <L.icon aria-hidden="true" className={cn("mt-0.5 h-5 w-5 shrink-0", L.cls)} />
                  <p className="text-sm text-ink">
                    <span className="font-semibold text-white">{t.area}</span> <span className={cn("text-xs", L.cls)}>({L.label})</span>
                    <br />
                    {t.text}
                  </p>
                </li>
              );
            })}
          </ul>
          {review.profile_missing.length > 0 && (
            <div className="mt-6">
              <h3 className="font-heading text-sm font-semibold text-white">Also missing from your profile (profile strength)</h3>
              <ul className="mt-2 list-disc pl-5 text-sm text-muted">
                {review.profile_missing.map((m) => <li key={m}>{m}</li>)}
              </ul>
              <Link href="/dashboard/career" className="text-link mt-2 inline-block text-sm">Complete your Career profile</Link>
            </div>
          )}
          <p className="mt-6 text-xs text-muted">These are automatic checks for common mistakes. A friend or mentor reading it is still the best review.</p>
        </Card>
      )}
    </div>
  );
}
