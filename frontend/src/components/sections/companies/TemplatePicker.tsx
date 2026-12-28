"use client";

import { FileText } from "lucide-react";
import { JOB_TEMPLATES } from "@/lib/jobTemplates";

/** #72: start the description from a template. */
export function TemplatePicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted">Start from a template:</span>
      {JOB_TEMPLATES.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onPick(t.text)}
          className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs text-ink hover:border-electric hover:text-white"
        >
          <FileText aria-hidden="true" className="h-3.5 w-3.5" /> {t.label}
        </button>
      ))}
    </div>
  );
}
