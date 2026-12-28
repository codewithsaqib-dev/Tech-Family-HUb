"use client";

import { Moon, Sun } from "lucide-react";
import { applyTheme, currentTheme } from "@/lib/theme";
import { cn } from "@/lib/cn";
import { useLang } from "@/components/providers/LangProvider";

/** #5 sun / moon switch. Both icons are rendered; CSS shows the right one, so nothing flickers on load. */
export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useLang();
  return (
    <button
      type="button"
      onClick={() => applyTheme(currentTheme() === "dark" ? "light" : "dark")}
      className={cn("btn btn-ghost h-11 w-11 px-0", className)}
      aria-label={t.theme.toggle}
      title={t.theme.toggle}
    >
      <Sun aria-hidden="true" className="only-dark h-[18px] w-[18px]" />
      <Moon aria-hidden="true" className="only-light h-[18px] w-[18px]" />
    </button>
  );
}
