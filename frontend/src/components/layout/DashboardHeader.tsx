import type { ReactNode } from "react";

export function DashboardHeader({
  title,
  text,
  action,
}: {
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-heading text-2xl font-bold text-white md:text-[1.75rem]">
          {title}
        </h1>
        {text && <p className="mt-1.5 text-sm text-muted">{text}</p>}
      </div>
      {action}
    </div>
  );
}
