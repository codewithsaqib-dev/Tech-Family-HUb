"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Ban, Flag, Inbox, Send } from "lucide-react";
import { messagesApi } from "@/lib/endpoints/inbox";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useAuth } from "@/hooks/useAuth";
import type { Conversation, ConversationDetail } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { Textarea } from "@/components/ui/Textarea";
import { Avatar } from "@/components/sections/career/Avatar";

const POLL_MS = 8000;

/** #42 Inbox: conversation list on the left, the open conversation on the right. Polls for new messages. */
export function MessagesView() {
  const { user } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const openId = params.get("c");
  const [list, setList] = useState<Conversation[] | null>(null);
  const [conv, setConv] = useState<ConversationDetail | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const loadList = useCallback(() => messagesApi.inbox().then(setList).catch((e) => setError(errorMessage(e))), []);
  const loadConv = useCallback(
    (id: string) => messagesApi.open(id).then(setConv).catch((e) => setError(errorMessage(e))),
    [],
  );

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (!openId) return setConv(null);
    void loadConv(openId);
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadConv(openId);
        void loadList();
      }
    }, POLL_MS);
    return () => window.clearInterval(t);
  }, [openId, loadConv, loadList]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [conv?.messages.length]);

  const send = async () => {
    if (!conv || !text.trim()) return;
    setSending(true);
    setError(null);
    try {
      setConv(await messagesApi.send(conv.id, text.trim()));
      setText("");
      void loadList();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const block = async () => {
    if (!conv) return;
    if (!conv.blocked_by_me && !window.confirm(`Block ${conv.other.full_name}? Neither of you can send messages until you unblock.`)) return;
    try {
      setConv(await messagesApi.block(conv.id, !conv.blocked_by_me));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (!user) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <Card padded={false} className={cn("overflow-hidden", openId && "hidden lg:block")}>
        {!list ? (
          <div className="p-5"><Spinner /></div>
        ) : list.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={Inbox} title="No messages yet" text="Companies and clients can message you here. You don't need to share your WhatsApp number." />
          </div>
        ) : (
          <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto">
            {list.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/dashboard/messages?c=${c.id}`}
                  className={cn("flex items-start gap-3 p-4 transition hover:bg-white/5", c.id === openId && "bg-electric/10")}
                >
                  <Avatar id={c.other.avatar_id} name={c.other.full_name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-sm", c.unread ? "font-semibold text-white" : "text-ink")}>{c.other.full_name}</p>
                    <p className="truncate text-xs text-muted">{c.last_message ?? ""}</p>
                  </div>
                  {c.unread && <span aria-label="Unread" className="mt-1.5 h-2 w-2 rounded-full bg-sunset" />}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card padded={false} className={cn("flex min-h-[60vh] flex-col", !openId && "hidden lg:flex")}>
        {!conv ? (
          <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted">
            {openId && !error ? <Spinner /> : "Choose a conversation."}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
              <div className="flex items-center gap-3">
                <button type="button" className="text-sm text-electric lg:hidden" onClick={() => router.push("/dashboard/messages")}>Back</button>
                <Avatar id={conv.other.avatar_id} name={conv.other.full_name} size="sm" />
                <div>
                  {conv.other.username ? (
                    <Link href={`/u/${conv.other.username}`} className="font-medium text-white hover:underline">{conv.other.full_name}</Link>
                  ) : (
                    <p className="font-medium text-white">{conv.other.full_name}</p>
                  )}
                  <p className="text-xs capitalize text-muted">{conv.other.role}</p>
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={block}>
                  <Ban aria-hidden="true" className="h-4 w-4" /> {conv.blocked_by_me ? "Unblock" : "Block"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setReporting(true)}>
                  <Flag aria-hidden="true" className="h-4 w-4" /> Report
                </Button>
              </div>
            </div>
            <ol className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
              {conv.messages.map((m) => {
                const mine = m.sender_id === user.id;
                return (
                  <li key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                    <div className={cn("max-w-[80%] rounded-card px-4 py-2 text-sm", mine ? "bg-primary text-snow" : "bg-white/5 text-ink")}>
                      <p className="whitespace-pre-line break-words">{m.body}</p>
                      <p className={cn("mt-1 text-[10px]", mine ? "text-white/70" : "text-muted")}>
                        {new Date(m.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                      </p>
                    </div>
                  </li>
                );
              })}
              <div ref={bottom} />
            </ol>
            {error && <Alert tone="error" className="mx-4">{error}</Alert>}
            {notice && <Alert tone="success" className="mx-4">{notice}</Alert>}
            <div className="border-t border-line p-4">
              {conv.can_send ? (
                <form
                  className="flex items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send();
                  }}
                >
                  <label htmlFor="msg-text" className="sr-only">Message</label>
                  <Textarea
                    id="msg-text"
                    rows={2}
                    maxLength={2000}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                    placeholder="Write a message. Never send money or your passwords."
                  />
                  <Button type="submit" loading={sending} aria-label="Send">
                    <Send aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </form>
              ) : (
                <p className="text-sm text-muted">{conv.blocked ? "This conversation is blocked." : "This member can't receive messages."}</p>
              )}
            </div>
          </>
        )}
      </Card>
      <Modal open={reporting} title="Report this conversation" onClose={() => setReporting(false)}>
        {conv && (
          <FieldsForm
            idPrefix="crep"
            submitLabel="Send report"
            fields={[
              { name: "reason", label: "Reason", type: "select", required: true, options: [
                { value: "scam", label: "Scam or asked for money" },
                { value: "spam", label: "Spam" },
                { value: "harassment", label: "Harassment" },
                { value: "other", label: "Other" },
              ] },
              { name: "details", label: "Details", type: "textarea", max: 1000 },
            ]}
            onSubmit={async (p) => {
              await messagesApi.report(conv.id, String(p.reason), (p.details as string) ?? undefined);
              setReporting(false);
              setError(null);
              setNotice("Thank you. Our team will check this conversation.");
            }}
            onCancel={() => setReporting(false)}
          />
        )}
      </Modal>
    </div>
  );
}
