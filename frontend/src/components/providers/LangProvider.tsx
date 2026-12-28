"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DICTS, type Dict, type Lang } from "@/lib/i18n/dictionaries";
import type { Prefs } from "@/lib/prefs";

interface LangValue {
  lang: Lang;
  t: Dict;
  prefs: Prefs;
}

const LangContext = createContext<LangValue | null>(null);

/** #20 the chosen language (and #128/#129 display settings) for client components. */
export function LangProvider({ lang, prefs, children }: { lang: Lang; prefs: Prefs; children: ReactNode }) {
  return <LangContext.Provider value={{ lang, t: DICTS[lang], prefs }}>{children}</LangContext.Provider>;
}

export function useLang(): LangValue {
  const ctx = useContext(LangContext);
  if (!ctx) return { lang: "en", t: DICTS.en, prefs: { lowdata: false, large: false, contrast: false, calm: false, underline: false } };
  return ctx;
}
