"use client";

import { useCallback, useState } from "react";
import { CheckCircle2, Inbox, Reply } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { SITE } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ContactMessage } from "@/types";

export function MessagesList() {
  const fetchPage = useCallback(
    (cursor: string | null) => api.admin.messages(cursor),
    [],
  );
  const { items, loading, loadingMore, error, hasMore, loadMore, setItems } =
    usePaginatedList<ContactMessage>(fetchPage);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const toggleHandled = async (m: ContactMessage) => {
    setBusy(m.id);
    setActionError(null);
    try {
      const updated = await api.admin.setMessageHandled(m.id, !m.handled);
      setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  /* #8 first step: Reply opens the email app with the address, subject and a quote ready.
     Sending straight from the website comes with the email service (#10). */
  const replyHref = (m: ContactMessage) =>
    `mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}&body=${encodeURIComponent(
      `Assalam o Alaikum ${m.name},\n\n\n\n— ${SITE.name} team (${SITE.email})\n\n> ${m.message.split("\n").join("\n> ")}`,
    )}`;

  return (
    <section aria-label="Contact messages">
      {(error || actionError) && (
        <Alert tone="error" className="mb-4">
          {error ?? actionError}
        </Alert>
      )}
      {loading ? (
        <div className="skeleton h-32 rounded-card" />
      ) : items.length === 0 ? (
        <EmptyState icon={Inbox} title="No messages yet" />
      ) : (
        <ul className="space-y-4">
          {items.map((m) => (
            <li key={m.id}>
              <Card
                as="article"
                aria-labelledby={`msg-${m.id}`}
                className={m.handled ? "opacity-70" : undefined}
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <h3
                    id={`msg-${m.id}`}
                    className="flex flex-wrap items-center gap-2 font-heading text-base font-semibold text-white"
                  >
                    {m.subject}
                    {m.handled ? (
                      <Badge tone="success">Handled</Badge>
                    ) : (
                      <Badge tone="verified">New</Badge>
                    )}
                  </h3>
                  <time dateTime={m.created_at} className="text-xs text-muted">
                    {formatDate(m.created_at)}
                  </time>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {m.name} ·{" "}
                  <a
                    href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}
                    className="text-link"
                  >
                    {m.email}
                  </a>
                </p>
                <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink">
                  {m.message}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                  <a href={replyHref(m)} className="btn btn-primary btn-sm">
                    <Reply aria-hidden="true" className="h-4 w-4" />
                    Reply
                  </a>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busy === m.id}
                    onClick={() => void toggleHandled(m)}
                  >
                    <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                    {m.handled ? "Mark as not handled" : "Mark as handled"}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <Button
          variant="outline"
          size="sm"
          className="mt-5"
          loading={loadingMore}
          onClick={() => void loadMore()}
        >
          Load more
        </Button>
      )}
    </section>
  );
}
