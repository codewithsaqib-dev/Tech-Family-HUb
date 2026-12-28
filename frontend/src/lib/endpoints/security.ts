import { request } from "@/lib/api";
import type { AuthResponse, Profile, SignupRole } from "@/types";

export interface SessionItem {
  id: string;
  user_agent: string | null;
  ip: string | null;
  started_at: string;
  last_active_at: string;
  current: boolean;
}

export const securityApi = {
  setup: () => request<{ secret: string; uri: string }>("POST", "/auth/2fa/setup"),
  enable: (code: string) => request<{ recovery_codes: string[] }>("POST", "/auth/2fa/enable", { body: { code } }),
  disable: (password: string, code: string) => request<{ message: string }>("POST", "/auth/2fa/disable", { body: { password, code } }),
  recoveryCodes: (code: string) => request<{ recovery_codes: string[] }>("POST", "/auth/2fa/recovery-codes", { body: { code } }),
  sessions: () => request<SessionItem[]>("GET", "/auth/sessions"),
  endSession: (id: string) => request<void>("DELETE", `/auth/sessions/${encodeURIComponent(id)}`),
  endOthers: () => request<{ message: string }>("POST", "/auth/sessions/end-others"),
  providers: () => request<{ providers: string[] }>("GET", "/auth/oauth/providers"),
  oauthSignup: (token: string) => request<{ email: string; full_name: string; provider: string }>("GET", "/auth/oauth/signup", { query: { token } }),
  oauthComplete: (data: { token: string; full_name: string; role: SignupRole; profile: Profile; website?: string; ref?: string | null }) =>
    request<AuthResponse>("POST", "/auth/oauth/complete", { body: data }),
};

/** Where the "Continue with ..." buttons send the browser (a full page load, not fetch). */
export function oauthStartUrl(provider: string, next?: string | null): string {
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  return `/api/v1/auth/oauth/${provider}/start${q}`;
}

/** "Chrome on Windows" from a browser's user-agent text (good enough for a sessions list). */
export function deviceName(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone / iPad" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}
