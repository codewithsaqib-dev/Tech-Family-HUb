"use client";

import { useEffect, useState } from "react";
import { messagesApi } from "@/lib/endpoints/inbox";
import { formatDate } from "@/lib/format";
import type { ConversationReport } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";

/** #42 reported conversations: read the messages, then dismiss or act (optionally suspend the sender). */
export function MessageReportsList() {
  const [status, setStatus] = useState("open");
  const [items, setItems] = useState<ConversationReport[] | null>(null);
  const load = () => messagesApi.adminReports(status).then(setItems).catch(() => setItems([]));
  useEffect(() => { setItems(null); void load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="mb-4 max-w-[200px]">
        <Select id="mr-status" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}
          options={[{ value: "open", label: "Open" }, { value: "dismissed", label: "Dismissed" }, { value: "action_taken", label: "Action taken" }]} />
      </div>
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">No reports here.</p> : (
        <ul className="space-y-4">
          {items.map((r) => (
            <li key={r.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-white">{r.reporter.full_name} reported {r.other.full_name} <Badge tone="danger">{r.reason}</Badge></p>
                    <p className="text-xs text-muted">{formatDate(r.created_at)}</p>
                    {r.details && <p className="mt-2 text-sm text-ink">{r.details}</p>}
                  </div>
                  {r.status === "open" && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="ghost" onClick={async () => { await messagesApi.adminAct(r.id, "dismissed"); void load(); }}>Dismiss</Button>
                      <Button size="sm" variant="outline" onClick={async () => { await messagesApi.adminAct(r.id, "action_taken"); void load(); }}>Mark handled</Button>
                      <Button size="sm" onClick={async () => { if (window.confirm(`Suspend ${r.other.full_name}?`)) { await messagesApi.adminAct(r.id, "action_taken", r.other.id); void load(); } }}>Suspend {r.other.full_name}</Button>
                    </div>
                  )}
                </div>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-electric">Read the last messages ({r.messages.length})</summary>
                  <ul className="mt-2 space-y-2">
                    {r.messages.map((m) => (
                      <li key={m.id} className="rounded-tile bg-white/5 p-2 text-sm">
                        <span className="text-xs text-muted">{m.sender_id === r.other.id ? r.other.full_name : r.reporter.full_name} · {formatDate(m.created_at)}</span>
                        <p className="whitespace-pre-line text-ink">{m.body}</p>
                      </li>
                    ))}
                  </ul>
                </details>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
