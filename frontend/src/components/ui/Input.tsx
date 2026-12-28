import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { errorId } from "@/components/ui/FormField";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { id, error, className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId(id) : undefined}
      className={cn("input", className)}
      {...rest}
    />
  );
});
