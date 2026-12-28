"use client";

import { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { errorMessage, fileUrl } from "@/lib/api";
import { filesApi } from "@/lib/endpoints/career";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

/** Several photos (office photos #40, culture photos #105, event gallery #86). */
export function PhotoListField({
  id,
  kind,
  value,
  max,
  onChange,
}: {
  id: string;
  kind: string;
  value: string[];
  max: number;
  onChange: (ids: string[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    setError(null);
    const ids = [...value];
    try {
      for (const f of Array.from(files).slice(0, max - ids.length)) ids.push((await filesApi.upload(kind, f)).id);
      onChange(ids);
    } catch (err) {
      setError(errorMessage(err));
      onChange(ids);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ul className="flex flex-wrap gap-3">
        {value.map((pid) => (
          <li key={pid} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo */}
            <img src={fileUrl(pid)} alt="" className="h-24 w-32 rounded-tile border border-line object-cover" />
            <button
              type="button"
              onClick={() => onChange(value.filter((x) => x !== pid))}
              className="absolute -right-2 -top-2 rounded-full bg-midnight p-1 text-white ring-1 ring-line"
              aria-label="Remove photo"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
        {value.length < max && (
          <li>
            <input id={id} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => add(e.target.files)} />
            <label htmlFor={id} className="flex h-24 w-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-tile border border-dashed border-line text-xs text-muted hover:border-electric hover:text-white">
              {busy ? <Spinner /> : <ImagePlus aria-hidden="true" className="h-5 w-5" />}
              Add photos
            </label>
          </li>
        )}
      </ul>
      {error && <Alert tone="error" className="mt-2">{error}</Alert>}
    </div>
  );
}
