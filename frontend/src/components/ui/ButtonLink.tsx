import Link, { type LinkProps } from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/Button";

type ButtonLinkProps = LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    fullWidth?: boolean;
    external?: boolean;
    children: ReactNode;
  };

export function ButtonLink({
  variant = "primary",
  size = "md",
  fullWidth,
  external,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  const classes = cn(buttonClasses(variant, size, fullWidth), className);
  if (external) {
    const { href, ...anchor } = rest;
    return (
      <a
        href={String(href)}
        target="_blank"
        rel="noopener noreferrer"
        className={classes}
        {...anchor}
      >
        {children}
      </a>
    );
  }
  return (
    <Link className={classes} {...rest}>
      {children}
    </Link>
  );
}
