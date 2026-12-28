"use client";

import { useEffect, useState } from "react";
import { ClipboardList } from "lucide-react";
import { companyApi } from "@/lib/endpoints/jobs";
import { canCompany } from "@/lib/auth";
import { useAuth } from "@/hooks/useAuth";
import type { CompanyProfile } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { CompanyProgress } from "@/components/sections/company3/CompanyProfileEditor";

/** Fix List 2 #18: profile first, then verification. Before the profile is complete the company is asked to finish
 *  it (with a percentage bar and what is missing); once complete it is told the profile went for verification. */
export function CompanyStatusCard() {
  const { user } = useAuth();
  const [c, setC] = useState<CompanyProfile | null>(null);
  const allowed = Boolean(user && user.role === "company" && canCompany(user, "profile.view"));
  useEffect(() => {
    if (allowed) companyApi.mine().then(setC).catch(() => setC(null));
  }, [allowed]);
  if (!user) return null;

  if (user.status === "rejected")
    return <Alert tone="error">Your account was not approved. Contact us if you think this is a mistake.</Alert>;
  if (user.status === "suspended")
    return <Alert tone="error">Your account has been suspended. Contact us if you think this is a mistake.</Alert>;
  if (user.role !== "company") {
    return user.status === "pending_verification" ? (
      <Alert tone="info">Your account is awaiting admin approval. You can post once it is approved.</Alert>
    ) : null;
  }
  if (!c) return null;
  const pending = user.status === "pending_verification";
  if (!pending && c.percent >= 100) return null;

  return (
    <Card as="section" aria-labelledby="company-status-title" className={pending ? "border-sunset/40" : undefined}>
      <div className="flex items-start gap-3">
        <ClipboardList aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0 text-sunset" />
        <div className="min-w-0 flex-1 space-y-3">
          {c.submitted_at || c.is_complete ? (
            <>
              <h2 id="company-status-title" className="font-heading text-lg font-semibold text-white">
                {pending ? "Your profile has been sent for verification" : "Your company profile"}
              </h2>
              {pending && (
                <p className="text-sm text-ink">
                  Our team usually checks within 24-48 hours; we may call your contact person. You can post opportunities once
                  it is approved.
                </p>
              )}
            </>
          ) : (
            <>
              <h2 id="company-status-title" className="font-heading text-lg font-semibold text-white">
                {pending ? "First complete your company profile" : "Finish your company profile"}
              </h2>
              <p className="text-sm text-ink">
                Add your logo, company details, registration documents, authorization letter, office photos and contact person.
                {pending
                  ? " When everything is filled, your account goes to our team for verification."
                  : " A complete profile shows on the Companies page and earns members' trust."}
              </p>
            </>
          )}
          <CompanyProgress percent={c.percent} />
          {c.missing.length > 0 && (
            <div>
              <p className="text-xs text-muted">Still to add:</p>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {c.missing.slice(0, 8).map((m) => (
                  <li key={m} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">{m}</li>
                ))}
                {c.missing.length > 8 && <li className="px-1 text-xs text-muted">and {c.missing.length - 8} more</li>}
              </ul>
            </div>
          )}
          {c.missing.length > 0 && canCompany(user, "profile.edit") && (
            <ButtonLink href="/dashboard/company/profile" size="sm">Open the company profile form</ButtonLink>
          )}
        </div>
      </div>
    </Card>
  );
}
