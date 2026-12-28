"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Flag } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, errorMessage } from "@/lib/api";
import { REPORT_REASONS } from "@/lib/constants";
import { reportSchema, type ReportValues } from "@/lib/validators";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Radio } from "@/components/ui/Radio";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/cn";

interface ReportButtonProps {
  opportunityId: string;
  title: string;
  className?: string;
}

/** #19: members report fake, scam or wrong posts. Three reports hide a post until an admin checks it. */
export function ReportButton({
  opportunityId,
  title,
  className,
}: ReportButtonProps) {
  const { user } = useAuth();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReportValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: { reason: "" as ReportValues["reason"], details: "" },
  });

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const classes = cn(
    "inline-flex items-center gap-1.5 text-xs text-muted transition hover:text-red-300",
    className,
  );

  if (!user) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/opportunities/${opportunityId}`)}`}
        className={classes}
      >
        <Flag aria-hidden="true" className="h-3.5 w-3.5" />
        Log in to report
      </Link>
    );
  }

  const onSubmit = async (v: ReportValues) => {
    setServerError(null);
    try {
      await api.opportunities.report(opportunityId, {
        reason: v.reason,
        details: v.details || null,
      });
      setDone(true);
    } catch (err) {
      setServerError(errorMessage(err));
    }
  };

  const close = () => {
    setOpen(false);
    setServerError(null);
    if (!done) reset();
  };

  return (
    <>
      <button
        type="button"
        className={classes}
        onClick={() => setOpen(true)}
        disabled={done}
      >
        <Flag aria-hidden="true" className="h-3.5 w-3.5" />
        {done ? "Reported" : "Report"}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={`report-title-${opportunityId}`}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        className="w-[min(92vw,480px)] rounded-card border border-line bg-card p-0 text-ink shadow-card backdrop:bg-midnight/80 backdrop:backdrop-blur-sm"
      >
        {done ? (
          <div className="space-y-4 p-6">
            <Alert tone="success">
              Thank you. Our team will check this post. We never share who
              reported it.
            </Alert>
            <div className="flex justify-end">
              <Button onClick={close}>Close</Button>
            </div>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="p-6">
            <h2
              id={`report-title-${opportunityId}`}
              className="font-heading text-lg font-semibold text-white"
            >
              Report this post
            </h2>
            <p className="mt-1 text-sm text-muted">{title}</p>
            <FormField
              as="legend"
              id={`report-reason-${opportunityId}`}
              label="What is wrong?"
              required
              error={errors.reason?.message}
              className="mt-5"
            >
              <div className="flex flex-col">
                {REPORT_REASONS.map((r) => (
                  <Radio
                    key={r.value}
                    id={`report-${opportunityId}-${r.value}`}
                    value={r.value}
                    label={r.label}
                    {...register("reason")}
                  />
                ))}
              </div>
            </FormField>
            <FormField
              id={`report-details-${opportunityId}`}
              label="Details (optional)"
              error={errors.details?.message}
              className="mt-4"
            >
              <Textarea
                id={`report-details-${opportunityId}`}
                rows={3}
                placeholder="e.g. They asked for a registration fee on WhatsApp"
                error={errors.details?.message}
                {...register("details")}
              />
            </FormField>
            {serverError && (
              <Alert tone="error" className="mt-4">
                {serverError}
              </Alert>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={isSubmitting}>
                Send report
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
