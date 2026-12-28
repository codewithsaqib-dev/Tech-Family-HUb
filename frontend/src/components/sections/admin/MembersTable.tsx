"use client";

import { useCallback, useState } from "react";
import { Download, Search, Users } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { ROLE_LABEL, STATUS_LABEL } from "@/lib/constants";
import { downloadText, formatDate } from "@/lib/format";
import { useDebounce } from "@/hooks/useDebounce";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { MemberFlags } from "@/components/sections/admin/MemberFlags";
import { StatusBadge } from "@/components/sections/dashboard/StatusBadge";
import type { AccountStatus, Role, User } from "@/types";

const ROLE_OPTIONS = [
  { value: "", label: "All roles" },
  ...(Object.keys(ROLE_LABEL) as Role[]).map((r) => ({
    value: r,
    label: ROLE_LABEL[r],
  })),
];
const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  ...(Object.keys(STATUS_LABEL) as AccountStatus[]).map((s) => ({
    value: s,
    label: STATUS_LABEL[s],
  })),
];

export function MembersTable() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [status, setStatus] = useState<AccountStatus | "">("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const term = useDebounce(q.trim(), 350);

  const query = {
    q: term || undefined,
    role: role || undefined,
    status: status || undefined,
  };
  const fetchPage = useCallback(
    (cursor: string | null) =>
      api.admin.users({
        q: term || undefined,
        role: role || undefined,
        status: status || undefined,
        cursor,
      }),
    [term, role, status],
  );
  const { items, loading, loadingMore, error, hasMore, loadMore, setItems } =
    usePaginatedList<User>(fetchPage);
  const [busy, setBusy] = useState<string | null>(null);

  /* #21: suspend (logs them out, blocks login) or reactivate a suspended member. */
  const setUserStatus = async (u: User, next: "active" | "suspended") => {
    if (
      next === "suspended" &&
      !window.confirm(
        `Suspend ${u.full_name}? They are logged out and cannot log in until reactivated.`,
      )
    )
      return;
    setBusy(u.id);
    setExportError(null);
    try {
      const updated = await api.admin.setUserStatus(u.id, next);
      setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setExportError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const csv = await api.admin.exportUsersCsv(query);
      downloadText(
        `techfamilyhub-members-${new Date().toISOString().slice(0, 10)}.csv`,
        csv,
      );
    } catch (err) {
      setExportError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card
      as="section"
      aria-label="Members"
      padded={false}
      className="overflow-hidden"
    >
      <div className="flex flex-col gap-3 p-5 sm:p-6 lg:flex-row lg:items-end">
        <div className="relative flex-1">
          <label htmlFor="members-search" className="sr-only">
            Search by name or email
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <input
            id="members-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or email"
            className="input pl-10"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:w-[360px]">
          <div>
            <label htmlFor="members-role" className="sr-only">
              Role
            </label>
            <Select
              id="members-role"
              value={role}
              onChange={(e) => setRole(e.target.value as Role | "")}
              options={ROLE_OPTIONS}
            />
          </div>
          <div>
            <label htmlFor="members-status" className="sr-only">
              Status
            </label>
            <Select
              id="members-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as AccountStatus | "")}
              options={STATUS_OPTIONS}
            />
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => void exportCsv()}
          loading={exporting}
        >
          {!exporting && <Download aria-hidden="true" className="h-4 w-4" />}
          Export CSV
        </Button>
      </div>

      {(error || exportError) && (
        <Alert tone="error" className="mx-5 mb-4 sm:mx-6">
          {error ?? exportError}
        </Alert>
      )}

      {loading ? (
        <div className="skeleton mx-5 mb-6 h-40 sm:mx-6" />
      ) : items.length === 0 ? (
        <div className="px-5 pb-6 sm:px-6">
          <EmptyState
            icon={Users}
            title="No members found"
            text="Try a different search or filter."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <caption className="sr-only">Members</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col">City</th>
                <th scope="col">Status</th>
                <th scope="col">Joined</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.id}>
                  <td>
                    <p className="font-medium text-white">{u.full_name}</p>
                    <a
                      href={`mailto:${u.email}`}
                      className="text-xs text-muted hover:text-white"
                    >
                      {u.email}
                    </a>
                  </td>
                  <td>{ROLE_LABEL[u.role]}</td>
                  <td>{u.profile?.city ?? "-"}</td>
                  <td>
                    <StatusBadge status={u.status} />
                  </td>
                  <td className="whitespace-nowrap">
                    {formatDate(u.created_at)}
                  </td>
                  <td className="text-right">
                    <MemberFlags user={u} onChange={(next) => setItems((list) => list.map((x) => (x.id === next.id ? next : x)))} />
                    {u.role !== "admin" && u.status === "suspended" && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busy === u.id}
                        onClick={() => void setUserStatus(u, "active")}
                      >
                        Reactivate
                      </Button>
                    )}
                    {u.role !== "admin" && u.status !== "suspended" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={busy === u.id}
                        onClick={() => void setUserStatus(u, "suspended")}
                      >
                        Suspend
                      </Button>
                    )}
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
