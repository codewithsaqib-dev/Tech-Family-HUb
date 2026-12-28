import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/cn";

type AlertTone = "error" | "success" | "info";

const STYLES: Record<AlertTone, { box: string; Icon: typeof Info }> = {
  error: {
    box: "border-danger/40 bg-danger/10 text-danger",
    Icon: AlertCircle,
  },
  success: {
    box: "border-success/40 bg-success/10 text-success",
    Icon: CheckCircle2,
  },
  info: { box: "border-electric/40 bg-electric/10 text-ink", Icon: Info },
};

export function Alert({
  tone = "info",
  children,
  className,
}: {
  tone?: AlertTone;
  children: ReactNode;
  className?: string;
}) {
  const { box, Icon } = STYLES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-tile border px-4 py-3 text-sm",
        box,
        className,
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
