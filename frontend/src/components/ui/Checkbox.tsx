import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  id: string;
  label: ReactNode;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox({ id, label, className, ...rest }, ref) {
    return (
      <label
        htmlFor={id}
        className={cn(
          "inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-[13px] text-ink sm:min-h-9",
          className,
        )}
      >
        <input ref={ref} id={id} type="checkbox" className="check" {...rest} />
        <span>{label}</span>
      </label>
    );
  },
);
