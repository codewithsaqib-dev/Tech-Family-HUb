"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardCheck } from "lucide-react";
import { applyHref } from "@/lib/format";
import { jobsApi } from "@/lib/endpoints/jobs";
import { useAuth } from "@/hooks/useAuth";
import type { Opportunity } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";

const MEMBER = ["student", "professional", "freelancer", "client"];

/** #65: members apply on the site (tracked in My applications), then continue to the company's link.
 *  #43: when the job needs a test, members take it first. */
export function ApplyButton({ opportunity: o, applied: appliedInitial }: { opportunity: Opportunity; applied: boolean }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(appliedInitial);
  const needsTest = (o.hiring_process === "test" || o.hiring_process === "test_and_interview") && o.test_id;
  const external = applyHref(o.apply_link);

  if (!user || !MEMBER.includes(user.role)) {
    return (
      <a href={external} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-lg flex-1">
        Apply now
      </a>
    );
  }

  if (applied) {
    return (
      <div className="flex flex-1 flex-col gap-2">
        <p className="inline-flex items-center gap-1.5 text-sm text-emerald-300">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> Applied. Track it in{" "}
          <Link href="/dashboard/applications" className="underline">My applications</Link>.
        </p>
        <a href={external} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
          Open the company&apos;s apply page
        </a>
      </div>
    );
  }

  return (
    <>
      <Button size="lg" className="flex-1" onClick={() => setOpen(true)}>
        Apply now
      </Button>
      <Modal open={open} title={`Apply: ${o.title}`} onClose={() => setOpen(false)}>
        {needsTest && (
          <Alert tone="info" className="mb-4">
            <p>This job needs a skill test first.</p>
            <Link href={`/tests/${o.test_id}`} className="btn btn-outline btn-sm mt-2">
              <ClipboardCheck aria-hidden="true" className="h-4 w-4" /> Take the test
            </Link>
          </Alert>
        )}
        <FieldsForm
          idPrefix="apply"
          submitLabel="Apply"
          fields={[
            { name: "message", label: "Short note to the company (optional)", type: "textarea", max: 2000, rows: 4 },
            { name: "share_cv", label: "Share my uploaded CV with this company", type: "checkbox" },
          ]}
          initial={{ share_cv: true }}
          onSubmit={async (p) => {
            await jobsApi.apply(o.id, (p.message as string) ?? null, p.share_cv === true);
            setApplied(true);
            setOpen(false);
            window.open(external, "_blank", "noopener,noreferrer");
          }}
          onCancel={() => setOpen(false)}
        />
        <p className="mt-3 text-xs text-muted">
          After you apply here, the company&apos;s own apply page opens. Never pay any fee to apply.
        </p>
      </Modal>
    </>
  );
}
