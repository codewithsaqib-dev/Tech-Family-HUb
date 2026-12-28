"use client";

import { Search } from "lucide-react";
import { FIELDS, OPPORTUNITY_TYPES, WORK_MODES } from "@/lib/constants";
import { Chip } from "@/components/ui/Chip";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { OpportunityFilters as Filters } from "@/hooks/useOpportunities";
import type { FieldKey, OpportunityType, WorkMode } from "@/types";

interface OpportunityFiltersProps {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
}

const TYPE_CHIPS: ReadonlyArray<{
  value: OpportunityType | "all";
  label: string;
}> = [{ value: "all", label: "All" }, ...OPPORTUNITY_TYPES];

export function OpportunityFilters({
  filters,
  onChange,
}: OpportunityFiltersProps) {
  return (
    <form
      role="search"
      aria-label="Filter opportunities"
      onSubmit={(e) => e.preventDefault()}
      className="glass-card flex flex-col gap-5 p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
        <div className="relative lg:w-[300px] lg:shrink-0">
          <label htmlFor="opp-search" className="sr-only">
            Search by title, company or skill
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <input
            id="opp-search"
            type="search"
            value={filters.q}
            onChange={(e) => onChange({ q: e.target.value })}
            placeholder="Search by title, company or skill"
            maxLength={100}
            className="input pl-10"
          />
        </div>

        <div
          role="group"
          aria-label="Opportunity type"
          className="flex flex-1 flex-wrap gap-2"
        >
          {TYPE_CHIPS.map((t) => (
            <Chip
              key={t.value}
              active={filters.type === t.value}
              onClick={() => onChange({ type: t.value })}
            >
              {t.label}
            </Chip>
          ))}
        </div>

        <div className="lg:w-[150px] lg:shrink-0">
          <label
            htmlFor="opp-field"
            className="mb-1.5 block text-xs text-muted"
          >
            Field
          </label>
          <Select
            id="opp-field"
            value={filters.field}
            onChange={(e) =>
              onChange({ field: e.target.value as FieldKey | "all" })
            }
            options={[{ value: "all", label: "All fields" }, ...FIELDS]}
          />
        </div>
      </div>

      <div className="sm:w-[180px]">
        <label htmlFor="opp-mode" className="mb-1.5 block text-xs text-muted">
          Work mode
        </label>
        <Select
          id="opp-mode"
          value={filters.mode}
          onChange={(e) => onChange({ mode: e.target.value as WorkMode })}
          options={WORK_MODES}
        />
      </div>
      <div className="sm:w-[160px]">
        <label htmlFor="opp-city" className="mb-1.5 block text-xs text-muted">
          City
        </label>
        <Input
          id="opp-city"
          value={filters.city}
          placeholder="Any city"
          onChange={(e) => onChange({ city: e.target.value })}
        />
      </div>
    </form>
  );
}
