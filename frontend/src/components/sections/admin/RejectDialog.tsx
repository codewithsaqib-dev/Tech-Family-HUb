"use client";

import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { rejectSchema, type RejectValues } from "@/lib/validators";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Textarea } from "@/components/ui/Textarea";

interface RejectDialogProps {
  /** Title of the item being rejected; null closes the dialog. */
  itemTitle: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void>;
}

/** Native <dialog>: focus trap, Escape to close and backdrop come from the browser. */
export function RejectDialog({
  itemTitle,
  onCancel,
  onConfirm,
}: RejectDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RejectValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (itemTitle && !dialog.open) {
      reset({ reason: "" });
      dialog.showModal();
    } else if (!itemTitle && dialog.open) {
      dialog.close();
    }
  }, [itemTitle, reset]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="reject-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="w-[min(92vw,480px)] rounded-card border border-line bg-card p-0 text-ink shadow-card backdrop:bg-midnight/80 backdrop:backdrop-blur-sm"
    >
      <form
        noValidate
        onSubmit={handleSubmit((v) => onConfirm(v.reason))}
        className="p-6"
      >
        <h2
          id="reject-title"
          className="font-heading text-lg font-semibold text-white"
        >
          Reject opportunity
        </h2>
        <p className="mt-1 text-sm text-muted">{itemTitle}</p>
        <FormField
          id="reject-reason"
          label="Reason (shown to the poster)"
          required
          error={errors.reason?.message}
          className="mt-5"
        >
          <Textarea
            id="reject-reason"
            rows={3}
            error={errors.reason?.message}
            {...register("reason")}
          />
        </FormField>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={isSubmitting}>
            Reject
          </Button>
        </div>
      </form>
    </dialog>
  );
}
