import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type BadgeTone = "verified" | "blue" | "success" | "danger";

const TONE: Record<BadgeTone, string> = {
  verified: "badge-verified",
  blue: "badge-blue",
  success: "badge-success",
  danger: "badge-danger",
};

export function Badge({
  tone = "blue",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return <span className={cn("badge", TONE[tone], className)}>{children}</span>;
}
