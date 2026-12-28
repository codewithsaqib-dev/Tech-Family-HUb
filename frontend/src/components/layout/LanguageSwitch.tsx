"use client";

import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { LANG_COOKIE } from "@/lib/i18n/dictionaries";
import { setCookie } from "@/lib/prefs";
import { cn } from "@/lib/cn";
import { useLang } from "@/components/providers/LangProvider";

/** #20 English / اردو switch. The page re-renders on the server in the other language.
 *  `compact` (Fix List 2 #8): a small icon with a short label, for the header next to Login / Sign up. */
export function LanguageSwitch({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { lang, t } = useLang();
  const router = useRouter();
  const next = lang === "en" ? "ur" : "en";
  return (
    <button
      type="button"
      lang={next}
      aria-label={t.switchLabel}
      title={t.switchLabel}
      onClick={() => {
        setCookie(LANG_COOKIE, next);
        router.refresh();
      }}
      className={cn(compact ? "btn btn-ghost h-11 gap-1 px-2 text-xs" : "btn btn-ghost btn-sm gap-1.5", className)}
    >
      <Languages aria-hidden="true" className="h-4 w-4" />
      <span className={next === "ur" ? "font-urdu" : undefined}>{compact && next === "en" ? "EN" : t.switchTo}</span>
    </button>
  );
}
