"use client";

import { cn } from "@/lib/cn";
import type { PermissionArea } from "@/types";

/** Fix List 2 #2/#17: tick exactly what a role (or a person) may do, area by area. "All" ticks a whole area. */
export function PermissionPicker({
  idPrefix,
  catalog,
  value,
  onChange,
  locked = [],
  className,
}: {
  idPrefix: string;
  catalog: ReadonlyArray<PermissionArea>;
  value: ReadonlyArray<string>;
  onChange: (next: string[]) => void;
  /** Already given by the role: shown ticked and greyed (for "extra permissions"). */
  locked?: ReadonlyArray<string>;
  className?: string;
}) {
  const set = new Set(value);
  const lockedSet = new Set(locked);
  const toggle = (key: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    onChange([...next].sort());
  };
  const toggleArea = (area: PermissionArea, on: boolean) => {
    const next = new Set(set);
    for (const a of area.actions) {
      if (lockedSet.has(a.key)) continue;
      if (on) next.add(a.key);
      else next.delete(a.key);
    }
    onChange([...next].sort());
  };
  return (
    <div className={cn("grid gap-3 sm:grid-cols-2", className)}>
      {catalog.map((area) => {
        const free = area.actions.filter((a) => !lockedSet.has(a.key));
        const all = free.length > 0 && free.every((a) => set.has(a.key));
        return (
          <fieldset key={area.area} className="rounded-tile border border-line p-3">
            <legend className="px-1 text-sm font-semibold text-white">{area.label}</legend>
            {free.length > 1 && (
              <label className="mb-1 flex min-h-9 cursor-pointer items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  className="check"
                  checked={all}
                  onChange={(e) => toggleArea(area, e.target.checked)}
                  aria-label={`All of ${area.label}`}
                />
                All
              </label>
            )}
            <ul className="space-y-0.5">
              {area.actions.map((a) => {
                const isLocked = lockedSet.has(a.key);
                const id = `${idPrefix}-${a.key}`;
                return (
                  <li key={a.key}>
                    <label htmlFor={id} className={cn("flex min-h-9 cursor-pointer items-center gap-2.5 text-[13px]", isLocked ? "text-muted" : "text-ink")}>
                      <input
                        id={id}
                        type="checkbox"
                        className="check"
                        checked={isLocked || set.has(a.key)}
                        disabled={isLocked}
                        onChange={(e) => toggle(a.key, e.target.checked)}
                      />
                      <span>
                        {a.label}
                        {isLocked && <span className="ms-1 text-[11px]">(from role)</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        );
      })}
    </div>
  );
}

/** "Opportunities: Approve, Reject · Reports: See reports" for a list of permissions. */
export function describePermissions(catalog: ReadonlyArray<PermissionArea>, perms: ReadonlyArray<string>): string {
  if (!perms.length) return "Nothing yet";
  const parts: string[] = [];
  for (const area of catalog) {
    const has = area.actions.filter((a) => perms.includes(a.key));
    if (!has.length) continue;
    parts.push(has.length === area.actions.length ? `${area.label}: everything` : `${area.label}: ${has.map((a) => a.label).join(", ")}`);
  }
  return parts.join(" · ");
}
