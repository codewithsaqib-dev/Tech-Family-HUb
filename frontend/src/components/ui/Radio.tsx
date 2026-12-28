import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface RadioProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  id: string;
  label: ReactNode;
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
  { id, label, className, ...rest },
  ref,
) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-[13px] text-ink sm:min-h-9",
        className,
      )}
    >
      <input ref={ref} id={id} type="radio" className="radio" {...rest} />
      <span>{label}</span>
    </label>
  );
});
