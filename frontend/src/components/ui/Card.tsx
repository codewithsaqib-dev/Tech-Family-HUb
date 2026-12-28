import type { HTMLAttributes, ElementType } from "react";
import { cn } from "@/lib/cn";

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  /** Lift on hover (interactive cards). */
  lift?: boolean;
  padded?: boolean;
}

export function Card({
  as: Tag = "div",
  lift = false,
  padded = true,
  className,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={cn(
        "glass-card",
        lift && "card-lift",
        padded && "p-5 sm:p-6",
        className,
      )}
      {...rest}
    />
  );
}
