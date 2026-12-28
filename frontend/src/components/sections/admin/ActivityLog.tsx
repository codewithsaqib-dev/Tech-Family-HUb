"use client";

import { useCallback, useEffect, useState } from "react";
import { History } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import type { AdminAccount, AdminAction } from "@/types";

function time(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Karachi",
  });
}

/** #108: who did what in the admin panel, newest first. */
export function ActivityLog() {
  const [adminId, setAdminId] = useState("");
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const fetchPage = useCallback(
    (cursor: string | null) => api.admin.activity(adminId || null, cursor),
    [adminId],
  );
  const { items, loading, loadingMore, error, hasMore, loadMore } =
    usePaginatedList<AdminAction>(fetchPage);

  useEffect(() => {
    api.admin
      .admins()
      .then(setAdmins)
      .catch(() => undefined);
  }, []);

  return (
    <section aria-label="Activity log">
      <div className="mb-5 max-w-xs">
        <Select
          id="activity-admin"
          aria-label="Filter by admin"
          placeholder="All admins"
          value={adminId}
          onChange={(e) => setAdminId(e.target.value)}
          options={admins.map((a) => ({ value: a.id, label: a.full_name }))}
        />
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {loading ? (
        <div className="skeleton h-40 rounded-card" />
      ) : items.length === 0 ? (
        <EmptyState icon={History} title="No admin actions yet" />
      ) : (
        <Card className="p-0">
          <ol className="divide-y divide-line">
            {items.map((a) => (
              <li
                key={a.id}
                className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:gap-4"
              >
                <time
                  dateTime={a.created_at}
                  className="w-40 shrink-0 text-xs text-muted"
                >
                  {formatDate(a.created_at)}, {time(a.created_at)}
                </time>
                <p className="text-sm text-ink">
                  <strong className="text-white">{a.admin_name}</strong>{" "}
                  {a.summary}
                </p>
              </li>
            ))}
          </ol>
        </Card>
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
