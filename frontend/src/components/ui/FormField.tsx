import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface FormFieldProps {
  id: string;
  label: ReactNode;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  /** Use "legend" for groups of checkboxes, radios or chips. */
  as?: "label" | "legend";
  children: ReactNode;
}

export function errorId(id: string): string {
  return `${id}-error`;
}

export function FormField({
  id,
  label,
  required,
  error,
  hint,
  className,
  as = "label",
  children,
}: FormFieldProps) {
  const labelContent = (
    <>
      {label}
      {required && <span aria-hidden="true"> *</span>}
      {required && <span className="sr-only"> (required)</span>}
    </>
  );

  if (as === "legend") {
    return (
      <fieldset
        className={cn("min-w-0", className)}
        aria-describedby={error ? errorId(id) : undefined}
      >
        <legend className="label">{labelContent}</legend>
        {children}
        {hint && !error && <p className="field-hint">{hint}</p>}
        {error && (
          <p id={errorId(id)} role="alert" className="field-error">
            {error}
          </p>
        )}
      </fieldset>
    );
  }

  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="label">
        {labelContent}
      </label>
      {children}
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && (
        <p id={errorId(id)} role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
