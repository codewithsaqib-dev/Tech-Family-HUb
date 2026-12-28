"use client";

import { useCallback, useState } from "react";
import { Bookmark } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { OpportunityRow } from "@/components/sections/dashboard/OpportunityRow";
import type { SavedItem } from "@/types";

export function SavedList() {
  const fetchPage = useCallback(
    (cursor: string | null) => api.users.saved(cursor),
    [],
  );
  const { items, loading, loadingMore, error, hasMore, loadMore, setItems } =
    usePaginatedList<SavedItem>(fetchPage);
  const [actionError, setActionError] = useState<string | null>(null);

  const remove = async (id: string) => {
    setActionError(null);
    try {
      await api.opportunities.unsave(id);
      setItems((prev) => prev.filter((i) => i.opportunity.id !== id));
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  return (
    <Card as="section" aria-labelledby="saved-title">
      <h2
        id="saved-title"
        className="font-heading text-lg font-semibold text-white"
      >
        Saved opportunities
      </h2>
      {(error || actionError) && (
        <Alert tone="error" className="mt-4">
          {error ?? actionError}
        </Alert>
      )}
      {loading ? (
        <div className="skeleton mt-4 h-24" />
      ) : items.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={Bookmark}
            title="Nothing saved yet"
            text="Tap the bookmark on any opportunity to keep it here."
            action={
              <ButtonLink href="/opportunities" size="sm" variant="outline">
                Browse opportunities
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <ul className="mt-2">
          {items.map((item) => (
            <OpportunityRow
              key={item.opportunity.id}
              opportunity={item.opportunity}
              meta={`Saved ${formatDate(item.saved_at)}`}
              onApply={() =>
                void api.opportunities
                  .recordApply(item.opportunity.id)
                  .catch(() => undefined)
              }
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void remove(item.opportunity.id)}
                >
                  Remove
                </Button>
              }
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
