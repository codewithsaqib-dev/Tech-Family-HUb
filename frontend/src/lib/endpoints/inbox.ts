import { request } from "@/lib/api";
import type {
  AppNotification,
  Conversation,
  ConversationDetail,
  ConversationReport,
} from "@/types/career";

const enc = encodeURIComponent;

export const notificationsApi = {
  list: () =>
    request<{ items: AppNotification[]; unread: number }>(
      "GET",
      "/notifications",
    ),
  counts: () =>
    request<{ notifications: number; messages: number }>(
      "GET",
      "/notifications/counts",
    ),
  markRead: (ids?: string[]) =>
    request<{ items: AppNotification[]; unread: number }>(
      "POST",
      "/notifications/read",
      { body: { ids: ids ?? null } },
    ),
};

export const messagesApi = {
  inbox: () => request<Conversation[]>("GET", "/messages"),
  open: (id: string) => request<ConversationDetail>("GET", `/messages/${enc(id)}`),
  start: (userId: string, body: string) =>
    request<ConversationDetail>("POST", "/messages", {
      body: { user_id: userId, body },
    }),
  send: (id: string, body: string) =>
    request<ConversationDetail>("POST", `/messages/${enc(id)}`, {
      body: { body },
    }),
  block: (id: string, on: boolean) =>
    request<ConversationDetail>("POST", `/messages/${enc(id)}/block`, {
      query: { on },
    }),
  report: (id: string, reason: string, details?: string) =>
    request<void>("POST", `/messages/${enc(id)}/report`, {
      body: { reason, details: details || null },
    }),
  adminReports: (status = "open") =>
    request<ConversationReport[]>("GET", "/admin/conversation-reports", {
      query: { status },
    }),
  adminAct: (
    id: string,
    status: "dismissed" | "action_taken",
    suspendUserId?: string,
  ) =>
    request<void>("PATCH", `/admin/conversation-reports/${enc(id)}`, {
      body: { status, suspend_user_id: suspendUserId ?? null },
    }),
};
