"use client";

import { useRef, useState } from "react";
import { FileUp, Paperclip, Trash2 } from "lucide-react";
import { errorMessage, fileUrl } from "@/lib/api";
import { filesApi } from "@/lib/endpoints/career";
import { Spinner } from "@/components/ui/Spinner";

interface FileFieldProps {
  id: string;
  kind: string;
  value: string;
  onChange: (id: string) => void;
  accept?: string;
  label?: string;
}

/** Uploads straight away and keeps only the upload id in the form. */
export function FileField({
  id,
  kind,
  value,
  onChange,
  accept = "image/*,application/pdf",
  label = "Choose file",
}: FileFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const up = await filesApi.upload(kind, file);
      setName(up.original_name);
      onChange(up.id);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={input}
          id={id}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <label htmlFor={id} className="btn btn-outline btn-sm cursor-pointer">
          {busy ? <Spinner /> : <FileUp aria-hidden="true" className="h-4 w-4" />}
          {value ? "Replace" : label}
        </label>
        {value && (
          <>
            <a
              href={fileUrl(value)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-electric hover:underline"
            >
              <Paperclip aria-hidden="true" className="h-3.5 w-3.5" />
              {name ?? "View file"}
            </a>
            <button
              type="button"
              onClick={() => {
                onChange("");
                setName(null);
              }}
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-red-300"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" /> Remove
            </button>
          </>
        )}
      </div>
      <p className="field-hint">Max 5 MB. Photos, PDF{accept.includes("word") ? " or Word" : ""}.</p>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
