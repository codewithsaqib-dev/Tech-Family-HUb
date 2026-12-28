import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconTile } from "@/components/ui/IconTile";

export function WarningCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="note"
      className={cn(
        "warning-card flex items-center gap-4 p-5 sm:p-6",
        className,
      )}
    >
      <IconTile icon={ShieldAlert} tone="orange" />
      <div className="text-sm leading-relaxed text-ink">{children}</div>
    </div>
  );
}
