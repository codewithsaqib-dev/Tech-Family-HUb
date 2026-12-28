/**
 * A small form kit for the many Phase 3 forms (profile sections, events, content, gigs...).
 * Each form is a list of FieldDef; the Zod schema and the payload conversion come from it.
 */
import { z } from "zod";

export type FieldValue = string | boolean;
export type FormValues = Record<string, FieldValue>;

interface BaseField {
  name: string;
  label: string;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  /** 2 = full width in the two-column grid. */
  span?: 1 | 2;
  /** Show the field only when this returns true (hidden fields are not validated or sent). */
  showIf?: (values: FormValues) => boolean;
}

export type FieldDef =
  | (BaseField & {
      type: "text" | "email" | "tel" | "url" | "date" | "datetime-local" | "month";
      /** Fewest characters (text only). */
      min?: number;
      max?: number;
    })
  | (BaseField & { type: "textarea"; min?: number; max?: number; rows?: number })
  | (BaseField & { type: "number"; min?: number; max?: number; step?: number })
  | (BaseField & {
      type: "select";
      options: ReadonlyArray<{ value: string; label: string }>;
    })
  | (BaseField & { type: "checkbox" })
  /** Comma-separated text in the form, a list of strings in the payload. */
  | (BaseField & { type: "tags"; maxItems?: number })
  /** Uploads a file of this kind; the value is the upload id. */
  | (BaseField & { type: "file"; kind: string; accept?: string });

const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*\.[^\s]+/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isVisible(f: FieldDef, values: FormValues): boolean {
  return !f.showIf || f.showIf(values);
}

/** Zod schema checking only the visible fields. */
export function buildSchema(fields: FieldDef[]) {
  return z.record(z.union([z.string(), z.boolean()])).superRefine((values, ctx) => {
    for (const f of fields) {
      if (!isVisible(f, values)) continue;
      const v = values[f.name];
      const text = typeof v === "string" ? v.trim() : "";
      const add = (message: string) =>
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [f.name], message });
      if (f.type === "checkbox") {
        if (f.required && v !== true) add("Please tick this box");
        continue;
      }
      if (!text) {
        if (f.required) add(`${f.label} is required`);
        continue;
      }
      if ("max" in f && f.max && f.type !== "number" && text.length > f.max)
        add(`Use at most ${f.max} characters`);
      if ((f.type === "text" || f.type === "textarea") && f.min && text.length < f.min)
        add(`Write at least ${f.min} characters`);
      if (f.type === "url" && !URL_RE.test(text))
        add("Enter a full link starting with https://");
      if (f.type === "email" && !EMAIL_RE.test(text)) add("Enter a valid email");
      if (f.type === "number") {
        const n = Number(text);
        if (Number.isNaN(n)) add("Enter a number");
        else {
          if (f.min !== undefined && n < f.min) add(`At least ${f.min}`);
          if (f.max !== undefined && n > f.max) add(`At most ${f.max}`);
        }
      }
      if (f.type === "tags" && f.maxItems && splitTags(text).length > f.maxItems)
        add(`Add at most ${f.maxItems}`);
    }
  });
}

export function splitTags(text: string): string[] {
  return Array.from(
    new Set(
      text
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  );
}

/** Form values -> JSON payload (empty text -> null, numbers, tag lists, booleans). */
export function toPayload(
  fields: FieldDef[],
  values: FormValues,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if (!isVisible(f, values)) continue;
    const v = values[f.name];
    if (f.type === "checkbox") {
      out[f.name] = v === true;
      continue;
    }
    const text = typeof v === "string" ? v.trim() : "";
    if (f.type === "tags") out[f.name] = splitTags(text);
    else if (f.type === "number") out[f.name] = text ? Number(text) : null;
    else if (f.type === "datetime-local")
      out[f.name] = text ? new Date(text).toISOString() : null;
    else out[f.name] = text || null;
  }
  return out;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Stored data -> form values (for "Edit"). */
export function toFormValues(
  fields: FieldDef[],
  data: Record<string, unknown> = {},
): FormValues {
  const out: FormValues = {};
  for (const f of fields) {
    const v = data[f.name];
    if (f.type === "checkbox") out[f.name] = v === true;
    else if (Array.isArray(v)) out[f.name] = v.join(", ");
    else if (v === null || v === undefined) out[f.name] = "";
    else if (f.type === "datetime-local" && typeof v === "string") {
      const d = new Date(v);
      out[f.name] = Number.isNaN(d.getTime())
        ? ""
        : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } else out[f.name] = String(v);
  }
  return out;
}
