"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { FilePlus2 } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { FIELD_LABEL, OPPORTUNITY_TYPE_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/sections/dashboard/StatusBadge";
import type { OwnedOpportunity } from "@/types";

export function MyPostsTable() {
  const fetchPage = useCallback(
    (cursor: string | null) => api.opportunities.mine(cursor),
    [],
  );
  const { items, loading, loadingMore, error, hasMore, loadMore, setItems } =
    usePaginatedList<OwnedOpportunity>(fetchPage);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  /* #22: close a post (off the public list at once) or re-post a closed/expired one (back to review). */
  const act = async (o: OwnedOpportunity, action: "close" | "repost") => {
    if (
      action === "close" &&
      !window.confirm(
        `Close "${o.title}"? It will disappear from the public list.`,
      )
    )
      return;
    setBusy(o.id);
    setActionError(null);
    try {
      const updated =
        action === "close"
          ? await api.opportunities.closeMine(o.id)
          : await api.opportunities.repostMine(o.id);
      setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card
      as="section"
      aria-labelledby="posts-title"
      padded={false}
      className="overflow-hidden"
    >
      <div className="p-5 sm:p-6">
        <h2
          id="posts-title"
          className="font-heading text-lg font-semibold text-white"
        >
          My posts
        </h2>
        <p className="mt-1 text-xs text-muted">
          Every post is reviewed by our team before it goes live. Editing a post
          sends it back for review.
        </p>
        {(error || actionError) && (
          <Alert tone="error" className="mt-4">
            {error || actionError}
          </Alert>
        )}
      </div>

      {loading ? (
        <div className="skeleton mx-5 mb-6 h-24 sm:mx-6" />
      ) : items.length === 0 ? (
        <div className="px-5 pb-6 sm:px-6">
          <EmptyState
            icon={FilePlus2}
            title="No posts yet"
            text="Post your first job, internship or project. It is free."
            action={
              <ButtonLink href="/dashboard/company/post" size="sm">
                Post an opportunity
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <caption className="sr-only">
              My posted opportunities and their review status
            </caption>
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Type</th>
                <th scope="col">Field</th>
                <th scope="col">Submitted</th>
                <th scope="col">Status</th>
                <th
                  scope="col"
                  className="text-right"
                  title="Members who pressed Apply"
                >
                  Apply clicks
                </th>
                <th
                  scope="col"
                  className="text-right"
                  title="Members who saved it"
                >
                  Saves
                </th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((o) => (
                <tr key={o.id}>
                  <td>
                    {o.status === "approved" ? (
                      <Link
                        href={`/opportunities/${o.id}`}
                        className="font-medium text-white hover:text-electric"
                      >
                        {o.title}
                      </Link>
                    ) : (
                      <p className="font-medium text-white">{o.title}</p>
                    )}
                    <p className="text-xs text-muted">{o.location}</p>
                  </td>
                  <td>{OPPORTUNITY_TYPE_LABEL[o.type]}</td>
                  <td>{FIELD_LABEL[o.field]}</td>
                  <td className="whitespace-nowrap">
                    {formatDate(o.created_at)}
                  </td>
                  <td>
                    <StatusBadge status={o.status} />
                    {o.status === "rejected" && o.reject_reason && (
                      <p className="mt-1.5 max-w-[220px] text-xs text-muted">
                        Reason: {o.reject_reason} Fix it with Edit and it goes
                        back for review.
                      </p>
                    )}
                    {o.status === "expired" && (
                      <p className="mt-1.5 max-w-[220px] text-xs text-muted">
                        The deadline passed. Edit it to set a new one.
                      </p>
                    )}
                  </td>
                  <td className="text-right tabular-nums text-white">
                    {o.apply_clicks ?? 0}
                  </td>
                  <td className="text-right tabular-nums text-white">
                    {o.saves ?? 0}
                  </td>
                  <td>
                    <div className="flex justify-end gap-2 whitespace-nowrap">
                      <ButtonLink
                        href={`/dashboard/company/applicants/${o.id}`}
                        size="sm"
                      >
                        Applicants
                      </ButtonLink>
                      <ButtonLink
                        href={`/dashboard/company/edit/${o.id}`}
                        size="sm"
                        variant="outline"
                      >
                        Edit
                      </ButtonLink>
                      {(o.status === "approved" || o.status === "pending") && (
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={busy === o.id}
                          onClick={() => void act(o, "close")}
                        >
                          Close
                        </Button>
                      )}
                      {o.status === "closed" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={busy === o.id}
                          onClick={() => void act(o, "repost")}
                        >
                          Re-post
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasMore && (
        <div className="p-5 sm:p-6">
          <Button
            variant="outline"
            size="sm"
            loading={loadingMore}
            onClick={() => void loadMore()}
          >
            Load more
          </Button>
        </div>
      )}
    </Card>
  );
}
