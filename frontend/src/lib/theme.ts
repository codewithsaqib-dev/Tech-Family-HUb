/** #5 light mode (Fix List 2). The visitor's choice is kept in a cookie on this device, so the server puts the
 *  right class on <html> before the page paints. No cookie = follow the phone's or laptop's own setting. */
export const THEME_COOKIE = "thf_theme";
export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";

export function isTheme(v: string | undefined | null): v is Theme {
  return v === "light" || v === "dark";
}

/** Class for <html>: theme-light / theme-dark, or nothing (follow the device). */
export function themeClass(t: Theme | null): string {
  return t ? `theme-${t}` : "";
}

/** The theme showing right now in the browser. */
export function currentTheme(): Theme {
  const html = document.documentElement;
  if (html.classList.contains("theme-light")) return "light";
  if (html.classList.contains("theme-dark")) return "dark";
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/** Apply a choice at once (and remember it on this device). */
export function applyTheme(choice: ThemeChoice): void {
  const html = document.documentElement;
  html.classList.remove("theme-light", "theme-dark");
  const secure = location.protocol === "https:" ? "; Secure" : "";
  if (choice === "system") {
    document.cookie = `${THEME_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  } else {
    html.classList.add(`theme-${choice}`);
    document.cookie = `${THEME_COOKIE}=${choice}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }
}

/** The stored choice ("system" when the visitor never chose). */
export function storedChoice(): ThemeChoice {
  const m = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`));
  const v = m ? decodeURIComponent(m[1] ?? "") : "";
  return isTheme(v) ? v : "system";
}
