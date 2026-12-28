"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { communityApi } from "@/lib/endpoints/community";
import { companyApi } from "@/lib/endpoints/jobs";
import { useAuth } from "@/hooks/useAuth";
import type { PostKind } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";
import { BOARD, postFields } from "@/components/sections/community/kinds";

export function NewPostButton({ kind, groupId, companyId, onCreated }: { kind: PostKind; groupId?: string; companyId?: string; onCreated?: () => void }) {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [companies, setCompanies] = useState<Array<{ value: string; label: string }>>([]);

  useEffect(() => {
    if (open && kind === "review") companyApi.list().then((l) => setCompanies(l.map((c) => ({ value: c.user_id, label: c.company_name })))).catch(() => undefined);
  }, [open, kind]);

  return (
    <>
      <Button size="sm" onClick={() => (user ? setOpen(true) : router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`))}>
        <Plus aria-hidden="true" className="h-4 w-4" /> {BOARD[kind].new}
      </Button>
      {done && <Alert tone="success" className="mt-3">{done}</Alert>}
      <Modal open={open} title={BOARD[kind].new} onClose={() => setOpen(false)} wide>
        {BOARD[kind].approval && <Alert tone="info" className="mb-4">Our team checks this before it is shown.</Alert>}
        <FieldsForm
          idPrefix={`np-${kind}`}
          fields={postFields(kind, companies)}
          initial={companyId ? { company_id: companyId } : {}}
          submitLabel="Post"
          onSubmit={async (p) => {
            const body: Record<string, unknown> = { ...p, kind, group_id: groupId ?? null };
            if (typeof p.rating === "string") body.rating = Number(p.rating);
            for (const k of ["tags", "tech_stack", "skills_needed"]) if (!body[k]) delete body[k];
            const created = await communityApi.create(body);
            setOpen(false);
            if (created.status === "pending") setDone(kind === "feedback" ? "Thank you! Your feedback reached the team." : "Sent. It will appear after our team checks it.");
            else router.push(`/community/post/${created.id}`);
            onCreated?.();
          }}
          onCancel={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}
