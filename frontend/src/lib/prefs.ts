/** #128 low-data mode and #129 accessibility settings, kept in a cookie so the server can apply them before paint. */
export const PREFS_COOKIE = "thf_prefs";
export const PREF_KEYS = ["lowdata", "large", "contrast", "calm", "underline"] as const;
export type PrefKey = (typeof PREF_KEYS)[number];
export type Prefs = Record<PrefKey, boolean>;

export function parsePrefs(raw: string | undefined | null): Prefs {
  const on = new Set((raw ?? "").split(/[.,]/));
  return Object.fromEntries(PREF_KEYS.map((k) => [k, on.has(k)])) as Prefs;
}

export function prefsToCookie(p: Prefs): string {
  return PREF_KEYS.filter((k) => p[k]).join(".");
}

/** Classes on <html> that globals.css uses. */
export function prefsClasses(p: Prefs): string {
  return PREF_KEYS.filter((k) => p[k]).map((k) => `pref-${k}`).join(" ");
}

export function setCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}
