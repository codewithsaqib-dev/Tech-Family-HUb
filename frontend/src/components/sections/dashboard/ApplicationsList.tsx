"use client";

import { useCallback } from "react";
import { MousePointerClick } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { OpportunityRow } from "@/components/sections/dashboard/OpportunityRow";
import type { ApplicationItem } from "@/types";

export function ApplicationsList() {
  const fetchPage = useCallback(
    (cursor: string | null) => api.users.applications(cursor),
    [],
  );
  const { items, loading, loadingMore, error, hasMore, loadMore } =
    usePaginatedList<ApplicationItem>(fetchPage);

  return (
    <Card as="section" aria-labelledby="applications-title">
      <h2
        id="applications-title"
        className="font-heading text-lg font-semibold text-white"
      >
        My applications
      </h2>
      <p className="mt-1 text-xs text-muted">
        Opportunities where you opened the apply link.
      </p>
      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}
      {loading ? (
        <div className="skeleton mt-4 h-24" />
      ) : items.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={MousePointerClick}
            title="No applications yet"
            text="When you click Apply on an opportunity, it shows up here."
          />
        </div>
      ) : (
        <ul className="mt-2">
          {items.map((item) => (
            <OpportunityRow
              key={item.opportunity.id}
              opportunity={item.opportunity}
              meta={`Applied ${formatDate(item.clicked_at)}`}
            />
          ))}
        </ul>
      )}
      {hasMore && (
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          loading={loadingMore}
          onClick={() => void loadMore()}
        >
          Load more
        </Button>
      )}
    </Card>
  );
}
