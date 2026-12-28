"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { errorMessage } from "@/lib/api";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { StarInput } from "@/components/sections/freelance/Stars";

/** #98 leave a review after finished work (both sides). */
export function ReviewButton({ target, name, onDone }: { target: { project_id?: string; order_id?: string }; name: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = target.project_id ?? target.order_id ?? "r";
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}><Star aria-hidden="true" className="h-4 w-4" /> Review {name}</Button>
      <Modal open={open} title={`Review ${name}`} onClose={() => setOpen(false)}>
        <div className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <StarInput id={`rv-${id}`} value={rating} onChange={setRating} />
          <FormField id={`rv-${id}-t`} label="How was it working together? (optional)">
            <Textarea id={`rv-${id}-t`} rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          </FormField>
          <p className="text-xs text-muted">Reviews are public and cannot be edited later.</p>
          <div className="flex gap-2">
            <Button loading={busy} onClick={async () => {
              setBusy(true); setError(null);
              try { await freelanceApi.review({ ...target, rating, text: text.trim() || undefined }); setOpen(false); onDone(); }
              catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
            }}>Post review</Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
