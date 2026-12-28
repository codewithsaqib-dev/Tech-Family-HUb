"use client";

import { useState } from "react";
import { Paperclip, Pencil, Plus, Trash2 } from "lucide-react";
import { careerApi } from "@/lib/endpoints/career";
import { errorMessage, fileUrl } from "@/lib/api";
import { ENTRY_FIELDS, ENTRY_TITLES, entrySummary } from "@/lib/career";
import type { Career, Entry, EntryKind } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";

/** One section of the career profile: a list with Add, Edit and Delete (#35). */
export function EntrySection({
  kind,
  career,
  onChange,
}: {
  kind: EntryKind;
  career: Career;
  onChange: (c: Career) => void;
}) {
  const [editing, setEditing] = useState<Entry | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fields = ENTRY_FIELDS[kind];
  const copy = ENTRY_TITLES[kind];
  const items = career.entries.filter((e) => e.kind === kind);

  const save = async (payload: Record<string, unknown>) => {
    const { file_id: fileId, ...data } = payload;
    const fid = typeof fileId === "string" ? fileId : null;
    const next =
      editing === "new"
        ? await careerApi.addEntry(kind, data, fid)
        : await careerApi.updateEntry((editing as Entry).id, data, fid);
    onChange(next);
    setEditing(null);
  };

  const remove = async (entry: Entry) => {
    if (!window.confirm("Delete this item?")) return;
    setError(null);
    try {
      onChange(await careerApi.deleteEntry(entry.id));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-base font-semibold text-white">{copy.title}</h2>
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" className="h-4 w-4" /> {copy.add}
        </Button>
      </div>
      {error && <Alert tone="error" className="mb-3">{error}</Alert>}
      {items.length === 0 ? (
        <p className="rounded-tile border border-dashed border-line p-5 text-center text-sm text-muted">{copy.empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((e) => {
            const sum = entrySummary(kind, e.data);
            return (
              <li key={e.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-white">{sum.title}</p>
                  {sum.sub && <p className="text-sm text-ink">{sum.sub}</p>}
                  {sum.meta && <p className="text-xs text-muted">{sum.meta}</p>}
                  {e.file_id && (
                    <a href={fileUrl(e.file_id)} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-electric hover:underline">
                      <Paperclip aria-hidden="true" className="h-3.5 w-3.5" /> Document
                    </a>
                  )}
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(e)} aria-label={`Edit ${sum.title}`}>
                    <Pencil aria-hidden="true" className="h-4 w-4" /> Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(e)} aria-label={`Delete ${sum.title}`}>
                    <Trash2 aria-hidden="true" className="h-4 w-4" /> Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Modal open={editing !== null} title={editing === "new" ? copy.add : `Edit ${copy.title.toLowerCase()}`} onClose={() => setEditing(null)} wide>
        {editing !== null && (
          <FieldsForm
            idPrefix={`entry-${kind}`}
            fields={fields}
            initial={editing === "new" ? {} : { ...editing.data, file_id: editing.file_id }}
            onSubmit={save}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>
    </Card>
  );
}
