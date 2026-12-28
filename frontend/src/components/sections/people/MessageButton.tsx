"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { messagesApi } from "@/lib/endpoints/inbox";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";

const STARTERS = ["company", "client", "admin"];

/** #42: companies, clients and admins can start a conversation; members reply. */
/** `anyone`: show it to members too (they are already connected, e.g. a proposal or an order). */
export function MessageButton({ userId, name, label = "Send message", anyone }: { userId: string; name: string; label?: string; anyone?: boolean }) {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (!user || user.id === userId || (!anyone && !STARTERS.includes(user.role))) return null;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <MessageSquare aria-hidden="true" className="h-4 w-4" /> {label}
      </Button>
      <Modal open={open} title={`Message ${name}`} onClose={() => setOpen(false)}>
        <FieldsForm
          idPrefix="msg"
          submitLabel="Send"
          fields={[{ name: "body", label: "Message", type: "textarea", required: true, max: 2000, rows: 5 }]}
          onSubmit={async (p) => {
            const conv = await messagesApi.start(userId, String(p.body));
            router.push(`/dashboard/messages?c=${conv.id}`);
          }}
          onCancel={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}
