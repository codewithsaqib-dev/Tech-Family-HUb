import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "@/components/ui/Spinner";

export type ButtonVariant = "primary" | "join" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

/* Literal class names so Tailwind keeps them in the build. */
const VARIANT: Record<ButtonVariant, string> = {
  primary: "btn-primary",
  join: "btn-join",
  outline: "btn-outline",
  ghost: "btn-ghost",
  danger: "btn-danger",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  fullWidth = false,
): string {
  return cn(
    "btn",
    VARIANT[variant],
    size === "sm" && "btn-sm",
    size === "lg" && "btn-lg",
    fullWidth && "w-full",
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      fullWidth,
      loading,
      disabled,
      className,
      children,
      type = "button",
      ...rest
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(buttonClasses(variant, size, fullWidth), className)}
        {...rest}
      >
        {loading && <Spinner />}
        {children}
      </button>
    );
  },
);
