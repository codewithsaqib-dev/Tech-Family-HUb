import "server-only";
import { cookies } from "next/headers";
import { DICTS, LANG_COOKIE, isLang, type Dict, type Lang } from "@/lib/i18n/dictionaries";
import { PREFS_COOKIE, parsePrefs, type Prefs } from "@/lib/prefs";
import { THEME_COOKIE, isTheme, type Theme } from "@/lib/theme";

export function getLang(): Lang {
  const v = cookies().get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "en";
}

export function getDict(): Dict {
  return DICTS[getLang()];
}

export function getPrefs(): Prefs {
  return parsePrefs(cookies().get(PREFS_COOKIE)?.value);
}

/** #5 the theme this device chose, or null to follow the device's own setting. */
export function getTheme(): Theme | null {
  const v = cookies().get(THEME_COOKIE)?.value;
  return isTheme(v) ? v : null;
}
