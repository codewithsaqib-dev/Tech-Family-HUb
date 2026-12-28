"use client";

import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { errorMessage, ApiError } from "@/lib/api";
import {
  buildSchema,
  isVisible,
  toFormValues,
  toPayload,
  type FieldDef,
  type FormValues,
} from "@/lib/formkit";
import { cn } from "@/lib/cn";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { FileField } from "@/components/ui/FileField";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";

interface FieldsFormProps {
  fields: FieldDef[];
  initial?: Record<string, unknown>;
  submitLabel?: string;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
  onCancel?: () => void;
  idPrefix?: string;
  /** Clear the form after a successful submit (for "add another" forms). */
  resetOnSuccess?: boolean;
}

export function FieldsForm({
  fields,
  initial,
  submitLabel = "Save",
  onSubmit,
  onCancel,
  idPrefix = "f",
  resetOnSuccess,
}: FieldsFormProps) {
  const schema = useMemo(() => buildSchema(fields), [fields]);
  const defaults = useMemo(() => toFormValues(fields, initial), [fields, initial]);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults });
  const values = watch();

  const submit = async (v: FormValues) => {
    setServerError(null);
    try {
      await onSubmit(toPayload(fields, v));
      if (resetOnSuccess) reset(toFormValues(fields, {}));
    } catch (err) {
      if (err instanceof ApiError) {
        for (const [k, msg] of Object.entries(err.fieldErrors))
          if (fields.some((f) => f.name === k)) setError(k, { message: msg });
      }
      setServerError(errorMessage(err));
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="space-y-5">
      {serverError && <Alert tone="error">{serverError}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.filter((f) => isVisible(f, values)).map((f) => {
          const id = `${idPrefix}-${f.name}`;
          const error = errors[f.name]?.message as string | undefined;
          const wide = f.span === 2 || f.type === "textarea" || f.type === "file";
          if (f.type === "checkbox") {
            return (
              <div key={f.name} className="sm:col-span-2">
                <Checkbox id={id} label={f.label} {...register(f.name)} />
                {f.hint && <p className="field-hint">{f.hint}</p>}
                {error && (
                  <p role="alert" className="field-error">
                    {error}
                  </p>
                )}
              </div>
            );
          }
          return (
            <FormField
              key={f.name}
              id={id}
              label={f.label}
              required={f.required}
              error={error}
              hint={f.type === "tags" ? (f.hint ?? "Separate with commas") : f.hint}
              className={cn(wide && "sm:col-span-2")}
            >
              {f.type === "textarea" ? (
                <Textarea id={id} rows={f.rows ?? 4} error={error} placeholder={f.placeholder} {...register(f.name)} />
              ) : f.type === "select" ? (
                <Select id={id} error={error} options={f.options} placeholder="Choose..." {...register(f.name)} />
              ) : f.type === "file" ? (
                <Controller
                  control={control}
                  name={f.name}
                  render={({ field }) => (
                    <FileField
                      id={id}
                      kind={f.kind}
                      accept={f.accept}
                      value={typeof field.value === "string" ? field.value : ""}
                      onChange={field.onChange}
                    />
                  )}
                />
              ) : (
                <Input
                  id={id}
                  error={error}
                  placeholder={f.placeholder}
                  type={f.type === "tags" ? "text" : f.type}
                  step={f.type === "number" ? (f.step ?? 1) : undefined}
                  {...register(f.name)}
                />
              )}
            </FormField>
          );
        })}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
