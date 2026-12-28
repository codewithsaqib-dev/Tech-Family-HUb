"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

export interface ListRow {
  name: string;
  level?: string | null;
}

/** Name + level rows (skills, languages) with quick suggestions. */
export function ListEditor({
  id,
  label,
  rows,
  levels,
  levelRequired,
  suggestions,
  max,
  onChange,
}: {
  id: string;
  label: string;
  rows: ListRow[];
  levels: ReadonlyArray<{ value: string; label: string }>;
  levelRequired?: boolean;
  suggestions: string[];
  max: number;
  onChange: (rows: ListRow[]) => void;
}) {
  const [name, setName] = useState("");
  const [level, setLevel] = useState(levelRequired ? (levels[0]?.value ?? "") : "");
  const has = (n: string) => rows.some((r) => r.name.toLowerCase() === n.toLowerCase());

  const add = (n: string, l = level) => {
    const clean = n.trim();
    if (!clean || has(clean) || rows.length >= max) return;
    onChange([...rows, { name: clean, level: l || null }]);
    setName("");
  };

  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-2">
        {rows.map((r) => (
          <li key={r.name} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/5 py-1 pl-3 pr-1.5 text-sm text-white">
            {r.name}
            {r.level && <span className="text-xs text-muted">· {r.level}</span>}
            <button
              type="button"
              onClick={() => onChange(rows.filter((x) => x.name !== r.name))}
              className="rounded-full p-1 text-muted hover:bg-white/10 hover:text-white"
              aria-label={`Remove ${r.name}`}
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
        {rows.length === 0 && <li className="text-sm text-muted">Nothing added yet.</li>}
      </ul>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-44 flex-1">
          <label htmlFor={`${id}-name`} className="label">
            {label}
          </label>
          <Input
            id={`${id}-name`}
            value={name}
            list={`${id}-list`}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(name);
              }
            }}
          />
          <datalist id={`${id}-list`}>
            {suggestions.filter((s) => !has(s)).map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <div className="w-40">
          <label htmlFor={`${id}-level`} className="label">
            Level
          </label>
          <Select
            id={`${id}-level`}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            options={levels}
            placeholder={levelRequired ? undefined : "No level"}
          />
        </div>
        <Button variant="outline" onClick={() => add(name)} disabled={!name.trim()}>
          <Plus aria-hidden="true" className="h-4 w-4" /> Add
        </Button>
      </div>
    </div>
  );
}
