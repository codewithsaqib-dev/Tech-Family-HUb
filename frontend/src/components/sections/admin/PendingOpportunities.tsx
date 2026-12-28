"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { canAdmin } from "@/lib/auth";
import { adminExtraApi } from "@/lib/endpoints/fixlist2";
import { useAuth } from "@/hooks/useAuth";
import { ClipboardCheck } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import {
  FIELD_LABEL,
  OPPORTUNITY_STATUS_LABEL,
  OPPORTUNITY_TYPE_LABEL,
} from "@/lib/constants";
import { applyHref, formatDate } from "@/lib/format";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tag } from "@/components/ui/Tag";
import { JobPromoteButtons } from "@/components/sections/admin/JobPromoteButtons";
import { StatusBadge } from "@/components/sections/dashboard/StatusBadge";
import { RejectDialog } from "@/components/sections/admin/RejectDialog";
import type { AdminOpportunity, OpportunityStatus } from "@/types";

const TABS: OpportunityStatus[] = [
  "pending",
  "approved",
  "rejected",
  "expired",
  "closed",
];

/** Admin review of opportunities. Fix List 2 #2: each button shows only for the matching permission.
 *  Fix List 2 #19: with `fixedStatus` (one accordion section per status) the status row is not shown. */
export function PendingOpportunities({ fixedStatus }: { fixedStatus?: OpportunityStatus } = {}) {
  const { user } = useAuth();
  const [chosen, setStatus] = useState<OpportunityStatus>("pending");
  const status = fixedStatus ?? chosen;
  const may = (p: string) => Boolean(user && canAdmin(user, p));
  const [rejecting, setRejecting] = useState<AdminOpportunity | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchPage = useCallback(
    (cursor: string | null) => api.admin.opportunities(status, cursor),
    [status],
  );
  const { items, loading, loadingMore, error, hasMore, loadMore, setItems } =
    usePaginatedList<AdminOpportunity>(fetchPage);

  /* #112 bulk actions: tick several posts, then approve or reject them in one go. */
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNote, setBulkNote] = useState<string | null>(null);
  const canBulk =
    may("opportunities.bulk") && (status === "pending" || status === "approved" || status === "rejected");
  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  const runBulk = async (action: "approve" | "reject") => {
    let reason: string | undefined;
    if (action === "reject") {
      reason =
        window.prompt(
          `Reason for rejecting ${selected.length} post(s)? The companies will see it.`,
        ) ?? undefined;
      if (!reason || reason.trim().length < 5) return;
    }
    setBulkBusy(true);
    setActionError(null);
    try {
      const res = await api.admin.bulkReview(selected, action, reason);
      setItems((prev) => prev.filter((x) => !selected.includes(x.id)));
      setSelected([]);
      setBulkNote(
        `${res.updated} updated${res.skipped ? `, ${res.skipped} skipped` : ""}.`,
      );
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBulkBusy(false);
    }
  };

  const remove = async (o: AdminOpportunity) => {
    if (!window.confirm(`Delete "${o.title}" for good? This cannot be undone.`)) return;
    setBusyId(o.id);
    setActionError(null);
    try {
      await adminExtraApi.deleteOpportunity(o.id);
      setItems((prev) => prev.filter((x) => x.id !== o.id));
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const review = async (
    o: AdminOpportunity,
    action: "approve" | "reject",
    reason?: string,
  ) => {
    setBusyId(o.id);
    setActionError(null);
    try {
      await api.admin.reviewOpportunity(o.id, { action, reason });
      setItems((prev) => prev.filter((x) => x.id !== o.id));
      setRejecting(null);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-label="Opportunity review">
      {!fixedStatus && <div
        role="group"
        aria-label="Status"
        className="mb-5 flex flex-wrap gap-2"
      >
        {TABS.map((t) => (
          <Chip
            key={t}
            active={status === t}
            onClick={() => {
              setStatus(t);
              setSelected([]);
              setBulkNote(null);
            }}
          >
            {OPPORTUNITY_STATUS_LABEL[t]}
          </Chip>
        ))}
      </div>}

      {(error || actionError) && (
        <Alert tone="error" className="mb-4">
          {error ?? actionError}
        </Alert>
      )}

      <div aria-live="polite">
        {bulkNote && (
          <Alert tone="success" className="mb-4">
            {bulkNote}
          </Alert>
        )}
      </div>
      {loading ? (
        <div className="space-y-4">
          <div className="skeleton h-48 rounded-card" />
          <div className="skeleton h-48 rounded-card" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title={`No ${OPPORTUNITY_STATUS_LABEL[status].toLowerCase()} opportunities`}
        />
      ) : (
        <>
          {canBulk && (
            <div className="sticky top-20 z-10 mb-4 flex flex-wrap items-center gap-3 rounded-card border border-line bg-card/95 px-4 py-3 backdrop-blur">
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-electric"
                  checked={
                    selected.length > 0 && selected.length === items.length
                  }
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? items.map((o) => o.id).slice(0, 50)
                        : [],
                    )
                  }
                />
                Select all
              </label>
              <span className="text-sm text-muted">
                {selected.length} selected
              </span>
              <div className="ml-auto flex gap-2">
                {status !== "approved" && may("opportunities.approve") && (
                  <Button
                    size="sm"
                    disabled={selected.length === 0}
                    loading={bulkBusy}
                    onClick={() => void runBulk("approve")}
                  >
                    Approve selected
                  </Button>
                )}
                {status !== "rejected" && may("opportunities.reject") && (
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={selected.length === 0 || bulkBusy}
                    onClick={() => void runBulk("reject")}
                  >
                    Reject selected
                  </Button>
                )}
              </div>
            </div>
          )}
          <ul className="space-y-4">
            {items.map((o) => (
              <li key={o.id}>
                <Card as="article" aria-labelledby={`adm-${o.id}`}>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {canBulk && (
                          <input
                            type="checkbox"
                            aria-label={`Select ${o.title}`}
                            className="h-4 w-4 accent-electric"
                            checked={selected.includes(o.id)}
                            onChange={() => toggle(o.id)}
                          />
                        )}
                        <h3
                          id={`adm-${o.id}`}
                          className="font-heading text-base font-semibold text-white"
                        >
                          {o.title}
                        </h3>
                        <Badge tone="blue">
                          {OPPORTUNITY_TYPE_LABEL[o.type]}
                        </Badge>
                        <StatusBadge status={o.status} />
                      </div>
                      <p className="mt-1 text-sm text-ink">{o.company_name}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-2">
                      {o.status === "approved" && may("opportunities.feature") && <JobPromoteButtons id={o.id} pinned={Boolean(o.pinned_at)} />}
                      {may("opportunities.edit") && (
                        <Link href={`/admin/opportunities/edit/${o.id}`} className="btn btn-outline btn-sm">Edit</Link>
                      )}
                      {may("opportunities.delete") && (
                        <Button size="sm" variant="ghost" disabled={busyId === o.id} onClick={() => void remove(o)}>Delete</Button>
                      )}
                      {(o.status === "pending" || o.status === "rejected") && may("opportunities.approve") && (
                        <Button
                          size="sm"
                          loading={busyId === o.id}
                          onClick={() => void review(o, "approve")}
                        >
                          Approve
                        </Button>
                      )}
                      {(o.status === "pending" || o.status === "approved") && may("opportunities.reject") && (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={busyId === o.id}
                          onClick={() => setRejecting(o)}
                        >
                          {o.status === "approved" ? "Take down" : "Reject"}
                        </Button>
                      )}
                    </div>
                  </div>

                  {(o.flag_reason || o.open_reports > 0) && (
                    <Alert tone="error" className="mt-4">
                      {o.flag_reason && <p>{o.flag_reason}</p>}
                      {o.open_reports > 0 && (
                        <p>
                          {o.open_reports} open report
                          {o.open_reports === 1 ? "" : "s"} from members.{" "}
                          <a href="/admin/reports" className="text-link">
                            See reports
                          </a>
                        </p>
                      )}
                    </Alert>
                  )}

                  <ul
                    className="mt-4 flex flex-wrap gap-2"
                    aria-label="Details"
                  >
                    <li>
                      <Tag>{o.location}</Tag>
                    </li>
                    <li>
                      <Tag>{FIELD_LABEL[o.field]}</Tag>
                    </li>
                    {o.deadline && (
                      <li>
                        <Tag>Deadline: {formatDate(o.deadline)}</Tag>
                      </li>
                    )}
                  </ul>

                  <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink">
                    {o.description}
                  </p>

                  <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-xs text-muted sm:grid-cols-2">
                    <div>
                      <dt className="inline">Contact: </dt>
                      <dd className="inline text-ink">
                        {o.contact_person} · {o.contact_email}
                        {o.contact_phone ? ` · ${o.contact_phone}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline">Apply: </dt>
                      <dd className="inline">
                        <a
                          href={applyHref(o.apply_link)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-link break-all"
                        >
                          {o.apply_link}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="inline">Posted by: </dt>
                      <dd className="inline text-ink">
                        {o.posted_by.full_name} ({o.posted_by.email})
                      </dd>
                    </div>
                    <div>
                      <dt className="inline">Submitted: </dt>
                      <dd className="inline text-ink">
                        {formatDate(o.created_at)}
                      </dd>
                    </div>
                    {o.reject_reason && (
                      <div className="sm:col-span-2">
                        <dt className="inline">Reject reason: </dt>
                        <dd className="inline text-ink">{o.reject_reason}</dd>
                      </div>
                    )}
                  </dl>
                </Card>
              </li>
            ))}
          </ul>
        </>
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

      <RejectDialog
        itemTitle={rejecting?.title ?? null}
        onCancel={() => setRejecting(null)}
        onConfirm={(reason) =>
          rejecting ? review(rejecting, "reject", reason) : Promise.resolve()
        }
      />
    </section>
  );
}
