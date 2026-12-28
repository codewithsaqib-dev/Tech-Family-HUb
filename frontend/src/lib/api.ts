/**
 * The one typed client for every backend call. Components never call fetch directly.
 * Requests go to /api/v1/*, which Next.js proxies to FastAPI (see next.config.mjs),
 * so auth cookies stay first-party and httpOnly.
 */
import type {
  AdminAccount,
  AdminAction,
  AdminCreatePayload,
  AdminUpdatePayload,
  Insights,
  AdminOpportunity,
  AdminReport,
  AdminReportActionPayload,
  Announcement,
  AnnouncementPayload,
  ChangePasswordPayload,
  DeleteAccountPayload,
  PublicAnnouncement,
  Report,
  ReportPayload,
  ReportStatus,
  ResetPasswordPayload,
  AdminReviewPayload,
  AdminStats,
  AdminUserQuery,
  ApplicationItem,
  AuthResponse,
  LoginResponse,
  ContactMessage,
  ContactPayload,
  ForgotPasswordPayload,
  LoginPayload,
  MessageResponse,
  Opportunity,
  OpportunityCreatePayload,
  OpportunityQuery,
  OpportunityStatus,
  OwnedOpportunity,
  Page,
  ProfileUpdatePayload,
  PublicStats,
  RegisterPayload,
  SavedItem,
  User,
} from "@/types";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  body?: unknown;
  query?: Record<string, QueryValue>;
  responseType?: "json" | "text";
}

export type Transport = <T>(
  method: Method,
  path: string,
  options?: RequestOptions,
) => Promise<T>;

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;
  /** Machine-readable reason, e.g. "two_factor_setup_required". */
  readonly code: string | null;

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {},
    code: string | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
  }
}

const BASE = "/api/v1";

export function buildQuery(query?: Record<string, QueryValue>): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

interface ValidationItem {
  loc?: Array<string | number>;
  msg?: string;
}

async function toApiError(res: Response): Promise<ApiError> {
  let message =
    res.status === 429
      ? "Too many attempts. Please wait a minute and try again."
      : "Something went wrong. Please try again.";
  const fieldErrors: Record<string, string> = {};
  let code: string | null = null;
  try {
    const data: unknown = await res.json();
    const detail = (data as { detail?: unknown }).detail;
    const rawCode = (data as { code?: unknown }).code;
    if (typeof rawCode === "string") code = rawCode;
    if (typeof detail === "string") {
      message = detail;
    } else if (Array.isArray(detail)) {
      for (const item of detail as ValidationItem[]) {
        const field = item.loc
          ?.filter((p) => p !== "body" && p !== "profile")
          .at(-1);
        if (field !== undefined && item.msg)
          fieldErrors[String(field)] = item.msg.replace(/^Value error, /, "");
      }
      message = "Please check the highlighted fields.";
    }
  } catch {
    /* non-JSON error body: keep the generic message */
  }
  if (code === "two_factor_setup_required" && typeof window !== "undefined") {
    // #48 staff accounts are sent to set up two-factor login first.
    window.dispatchEvent(new CustomEvent("thf:2fa-required"));
  }
  return new ApiError(res.status, message, fieldErrors, code);
}

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time, shared by every request that hit a 401. */
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${BASE}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

const httpTransport: Transport = async <T>(
  method: Method,
  path: string,
  options: RequestOptions = {},
) => {
  const url = `${BASE}${path}${buildQuery(options.query)}`;
  const init: RequestInit = {
    method,
    credentials: "include",
    headers:
      options.body !== undefined
        ? { "Content-Type": "application/json" }
        : undefined,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  };

  let res = await fetch(url, init);
  const isAuthCall =
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/oauth") ||
    path.startsWith("/auth/refresh") ||
    path.startsWith("/auth/register");
  if (res.status === 401 && !isAuthCall && (await refreshSession())) {
    res = await fetch(url, init);
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (
    options.responseType === "text" ? await res.text() : await res.json()
  ) as T;
};

/** The shared transport. Phase 3 modules build their typed endpoints on it in lib/endpoints/*. */
export const request: Transport = httpTransport;

/** Multipart upload (#35 files). Same cookies and refresh as every other call. */
export async function uploadFile<T>(path: string, form: FormData): Promise<T> {
  const url = `${BASE}${path}`;
  const init: RequestInit = { method: "POST", credentials: "include", body: form };
  let res = await fetch(url, init);
  if (res.status === 401 && (await refreshSession())) res = await fetch(url, init);
  if (!res.ok) throw await toApiError(res);
  return (await res.json()) as T;
}

/** URL of an uploaded file (photo, certificate, CV). */
export function fileUrl(id: string, download = false): string {
  return `${BASE}/files/${encodeURIComponent(id)}${download ? "?download=true" : ""}`;
}

/** Direct link for downloads the browser should save (Word resume, my data). */
export function apiUrl(path: string): string {
  return `${BASE}${path}`;
}

export const api = {
  auth: {
    register: (data: RegisterPayload) =>
      request<AuthResponse>("POST", "/auth/register", { body: data }),
    login: (data: LoginPayload) =>
      request<LoginResponse>("POST", "/auth/login", { body: data }),
    loginCode: (ticket: string, code: string) =>
      request<LoginResponse>("POST", "/auth/login/2fa", { body: { ticket, code } }),
    logout: () => request<void>("POST", "/auth/logout"),
    me: () => request<User>("GET", "/auth/me"),
    forgotPassword: (data: ForgotPasswordPayload) =>
      request<MessageResponse>("POST", "/auth/forgot-password", { body: data }),
    resetPassword: (data: ResetPasswordPayload) =>
      request<MessageResponse>("POST", "/auth/reset-password", { body: data }),
  },

  users: {
    me: () => request<User>("GET", "/users/me"),
    updateMe: (data: ProfileUpdatePayload) =>
      request<User>("PATCH", "/users/me", { body: data }),
    saved: (cursor?: string | null) =>
      request<Page<SavedItem>>("GET", "/users/me/saved", { query: { cursor } }),
    applications: (cursor?: string | null) =>
      request<Page<ApplicationItem>>("GET", "/users/me/applications", {
        query: { cursor },
      }),
    changePassword: (data: ChangePasswordPayload) =>
      request<MessageResponse>("POST", "/users/me/password", { body: data }),
    /** Fix List 2 #4: change the login email (current password needed). */
    changeEmail: (data: { new_email: string; password: string }) =>
      request<User>("POST", "/users/me/email", { body: data }),
    deleteMe: (data: DeleteAccountPayload) =>
      request<void>("DELETE", "/users/me", { body: data }),
  },

  opportunities: {
    list: (q: OpportunityQuery = {}) =>
      request<Page<Opportunity>>("GET", "/opportunities", {
        query: {
          q: q.q,
          type: q.type,
          field: q.field,
          remote: q.remote,
          work_mode: q.work_mode,
          abroad: q.abroad,
          city: q.city,
          company: q.company,
          cursor: q.cursor,
          limit: q.limit,
        },
      }),
    get: (id: string) =>
      request<Opportunity>("GET", `/opportunities/${encodeURIComponent(id)}`),
    create: (data: OpportunityCreatePayload) =>
      request<OwnedOpportunity>("POST", "/opportunities", { body: data }),
    mine: (cursor?: string | null) =>
      request<Page<OwnedOpportunity>>("GET", "/opportunities/mine", {
        query: { cursor },
      }),
    getMine: (id: string) =>
      request<OwnedOpportunity>(
        "GET",
        `/opportunities/mine/${encodeURIComponent(id)}`,
      ),
    updateMine: (id: string, data: OpportunityCreatePayload) =>
      request<OwnedOpportunity>(
        "PATCH",
        `/opportunities/mine/${encodeURIComponent(id)}`,
        { body: data },
      ),
    closeMine: (id: string) =>
      request<OwnedOpportunity>(
        "POST",
        `/opportunities/mine/${encodeURIComponent(id)}/close`,
      ),
    repostMine: (id: string) =>
      request<OwnedOpportunity>(
        "POST",
        `/opportunities/mine/${encodeURIComponent(id)}/repost`,
      ),
    report: (id: string, data: ReportPayload) =>
      request<Report>(
        "POST",
        `/opportunities/${encodeURIComponent(id)}/report`,
        { body: data },
      ),
    save: (id: string) =>
      request<void>("POST", `/opportunities/${encodeURIComponent(id)}/save`),
    unsave: (id: string) =>
      request<void>("DELETE", `/opportunities/${encodeURIComponent(id)}/save`),
    recordApply: (id: string) =>
      request<void>(
        "POST",
        `/opportunities/${encodeURIComponent(id)}/apply-click`,
      ),
  },

  contact: {
    send: (data: ContactPayload) =>
      request<MessageResponse>("POST", "/contact", { body: data }),
  },

  stats: {
    public: () => request<PublicStats>("GET", "/stats"),
  },

  announcement: {
    active: () => request<PublicAnnouncement | null>("GET", "/announcement"),
    /** Fix List 2 #9: every live announcement, for the news ticker. */
    all: () => request<PublicAnnouncement[]>("GET", "/announcements"),
  },

  admin: {
    stats: () => request<AdminStats>("GET", "/admin/stats"),
    users: (q: AdminUserQuery = {}) =>
      request<Page<User>>("GET", "/admin/users", {
        query: {
          q: q.q,
          role: q.role,
          status: q.status,
          cursor: q.cursor,
          limit: q.limit,
        },
      }),
    exportUsersCsv: (q: AdminUserQuery = {}) =>
      request<string>("GET", "/admin/users/export", {
        query: { q: q.q, role: q.role, status: q.status },
        responseType: "text",
      }),
    verifyUser: (id: string, approve: boolean) =>
      request<User>("PATCH", `/admin/users/${encodeURIComponent(id)}/verify`, {
        body: { approve },
      }),
    opportunities: (
      status: OpportunityStatus = "pending",
      cursor?: string | null,
    ) =>
      request<Page<AdminOpportunity>>("GET", "/admin/opportunities", {
        query: { status, cursor },
      }),
    reviewOpportunity: (id: string, data: AdminReviewPayload) =>
      request<AdminOpportunity>(
        "PATCH",
        `/admin/opportunities/${encodeURIComponent(id)}`,
        { body: data },
      ),
    messages: (cursor?: string | null) =>
      request<Page<ContactMessage>>("GET", "/admin/messages", {
        query: { cursor },
      }),
    setMessageHandled: (id: string, handled: boolean) =>
      request<ContactMessage>(
        "PATCH",
        `/admin/messages/${encodeURIComponent(id)}`,
        { body: { handled } },
      ),
    setUserStatus: (id: string, status: "active" | "suspended") =>
      request<User>("PATCH", `/admin/users/${encodeURIComponent(id)}/status`, {
        body: { status },
      }),
    reports: (status: ReportStatus = "open", cursor?: string | null) =>
      request<Page<AdminReport>>("GET", "/admin/reports", {
        query: { status, cursor },
      }),
    actOnReport: (id: string, data: AdminReportActionPayload) =>
      request<AdminReport>(
        "PATCH",
        `/admin/reports/${encodeURIComponent(id)}`,
        { body: data },
      ),
    announcements: () => request<Announcement[]>("GET", "/admin/announcements"),
    createAnnouncement: (data: AnnouncementPayload) =>
      request<Announcement>("POST", "/admin/announcements", { body: data }),
    updateAnnouncement: (id: string, data: AnnouncementPayload) =>
      request<Announcement>(
        "PATCH",
        `/admin/announcements/${encodeURIComponent(id)}`,
        { body: data },
      ),
    deleteAnnouncement: (id: string) =>
      request<void>("DELETE", `/admin/announcements/${encodeURIComponent(id)}`),
    bulkReview: (
      ids: string[],
      action: "approve" | "reject",
      reason?: string,
    ) =>
      request<{ updated: number; skipped: number }>(
        "POST",
        "/admin/opportunities/bulk",
        {
          body: { ids, action, reason: reason ?? null },
        },
      ),
    insights: () => request<Insights>("GET", "/admin/insights"),
    admins: () => request<AdminAccount[]>("GET", "/admin/admins"),
    createAdmin: (data: AdminCreatePayload) =>
      request<AdminAccount>("POST", "/admin/admins", { body: data }),
    updateAdmin: (id: string, data: AdminUpdatePayload) =>
      request<AdminAccount>(
        "PATCH",
        `/admin/admins/${encodeURIComponent(id)}`,
        { body: data },
      ),
    resetAdminPassword: (id: string, password: string) =>
      request<MessageResponse>(
        "POST",
        `/admin/admins/${encodeURIComponent(id)}/password`,
        { body: { password } },
      ),
    removeAdmin: (id: string) =>
      request<void>("DELETE", `/admin/admins/${encodeURIComponent(id)}`),
    activity: (adminId?: string | null, cursor?: string | null) =>
      request<Page<AdminAction>>("GET", "/admin/activity", {
        query: { admin_id: adminId, cursor },
      }),
  },
};

/** Human-friendly message for any thrown value. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return "Network error. Check your connection and try again.";
}
