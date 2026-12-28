"use client";

import { useCallback, useState } from "react";
import { api } from "@/lib/api";
import { PAGE_SIZE } from "@/lib/constants";
import { useDebounce } from "@/hooks/useDebounce";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import type { FieldKey, Opportunity, OpportunityType, WorkMode } from "@/types";

export interface OpportunityFilters {
  q: string;
  type: OpportunityType | "all";
  field: FieldKey | "all";
  mode: WorkMode;
  city: string;
}

export const DEFAULT_FILTERS: OpportunityFilters = {
  q: "",
  type: "all",
  field: "all",
  mode: "all",
  city: "",
};

export function useOpportunities() {
  const [filters, setFilters] = useState<OpportunityFilters>(DEFAULT_FILTERS);
  const q = useDebounce(filters.q.trim(), 350);
  const { type, field, mode } = filters;
  const city = useDebounce(filters.city.trim(), 350);

  const fetchPage = useCallback(
    (cursor: string | null) =>
      api.opportunities.list({
        q: q || undefined,
        type: type === "all" ? undefined : type,
        field: field === "all" ? undefined : field,
        work_mode: mode === "all" || mode === "abroad" ? undefined : mode,
        abroad: mode === "abroad" ? true : undefined,
        city: city || undefined,
        cursor,
        limit: PAGE_SIZE,
      }),
    [q, type, field, mode, city],
  );

  const list = usePaginatedList<Opportunity>(fetchPage);
  const { setItems } = list;

  const updateFilters = useCallback((patch: Partial<OpportunityFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  /** Optimistic save toggle; reverts if the request fails. */
  const toggleSave = useCallback(
    async (item: Opportunity) => {
      const next = !item.is_saved;
      setItems((prev) =>
        prev.map((o) => (o.id === item.id ? { ...o, is_saved: next } : o)),
      );
      try {
        if (next) await api.opportunities.save(item.id);
        else await api.opportunities.unsave(item.id);
      } catch (err) {
        setItems((prev) =>
          prev.map((o) => (o.id === item.id ? { ...o, is_saved: !next } : o)),
        );
        throw err;
      }
    },
    [setItems],
  );

  return { ...list, filters, updateFilters, toggleSave };
}
