"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { REPORT_REASON_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/sections/dashboard/StatusBadge";
import type {
  AdminReport,
  AdminReportActionPayload,
  ReportStatus,
} from "@/types";

const TABS: ReadonlyArray<{ value: ReportStatus; label: string }> = [
  { value: "open", label: "Open" },
  { value: "action_taken", label: "Action taken" },
  { value: "dismissed", label: "Dismissed" },
];

/** #19: member reports of fake, scam or wrong posts. */
export function ReportsList() {
  const [status, setStatus] = useState<ReportStatus>("open");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const fetchPage = useCallback(
    (cursor: string | null) => api.admin.reports(status, cursor),
    [status],
  );
  const { items, loading, loadingMore, error, hasMore, loadMore, reload } =
    usePaginatedList<AdminReport>(fetchPage);

  const act = async (
    r: AdminReport,
    action: AdminReportActionPayload["action"],
  ) => {
    const confirmText: Record<typeof action, string | null> = {
      dismiss: null,
      remove_job: `Remove "${r.opportunity.title}"? It is rejected and every open report on it is closed.`,
      block_poster: `Remove the job AND suspend ${r.poster.full_name}? They are logged out and cannot log in.`,
    };
    const text = confirmText[action];
    if (text && !window.confirm(text)) return;
    setBusy(r.id);
    setActionError(null);
    try {
      await api.admin.actOnReport(r.id, { action });
      await reload(); // one action can settle several reports
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-label="Reports">
      <div
        role="group"
        aria-label="Status"
        className="mb-5 flex flex-wrap gap-2"
      >
        {TABS.map((t) => (
          <Chip
            key={t.value}
            active={status === t.value}
            onClick={() => setStatus(t.value)}
          >
            {t.label}
          </Chip>
        ))}
      </div>
      {(error || actionError) && (
        <Alert tone="error" className="mb-4">
          {error ?? actionError}
        </Alert>
      )}
      {loading ? (
        <div className="skeleton h-40 rounded-card" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title={status === "open" ? "No open reports" : "Nothing here yet"}
        />
      ) : (
        <ul className="space-y-4">
          {items.map((r) => (
            <li key={r.id}>
              <Card as="article" aria-labelledby={`rep-${r.id}`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="danger">
                        {REPORT_REASON_LABEL[r.reason]}
                      </Badge>
                      {r.reports_for_job > 1 && (
                        <Badge tone="verified">
                          {r.reports_for_job} open reports on this post
                        </Badge>
                      )}
                    </div>
                    <h3
                      id={`rep-${r.id}`}
                      className="mt-2 font-heading text-base font-semibold text-white"
                    >
                      {r.opportunity.status === "approved" ? (
                        <Link
                          href={`/opportunities/${r.opportunity.id}`}
                          className="hover:text-electric"
                          target="_blank"
                        >
                          {r.opportunity.title}
                        </Link>
                      ) : (
                        r.opportunity.title
                      )}
                    </h3>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                      {r.opportunity.company_name} ·{" "}
                      <StatusBadge status={r.opportunity.status} />
                    </p>
                  </div>
                  <time dateTime={r.created_at} className="text-xs text-muted">
                    {formatDate(r.created_at)}
                  </time>
                </div>

                {r.details && (
                  <blockquote className="mt-4 rounded-tile border-l-2 border-red-400/60 bg-white/[0.03] px-4 py-3 text-sm text-ink">
                    {r.details}
                  </blockquote>
                )}

                <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-xs text-muted sm:grid-cols-2">
                  <div>
                    <dt className="inline">Reported by: </dt>
                    <dd className="inline text-ink">
                      {r.reporter.full_name} ({r.reporter.email})
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Posted by: </dt>
                    <dd className="inline text-ink">
                      {r.poster.full_name} ({r.poster.email})
                    </dd>
                  </div>
                </dl>

                {r.status === "open" && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      loading={busy === r.id}
                      onClick={() => void act(r, "dismiss")}
                    >
                      Dismiss report
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy === r.id}
                      onClick={() => void act(r, "remove_job")}
                    >
                      Remove job
                    </Button>
                    {r.poster.role !== "admin" && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy === r.id}
                        onClick={() => void act(r, "block_poster")}
                      >
                        Remove job & suspend poster
                      </Button>
                    )}
                  </div>
                )}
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
