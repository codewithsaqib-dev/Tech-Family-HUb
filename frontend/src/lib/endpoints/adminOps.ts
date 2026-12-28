import { request } from "@/lib/api";

export interface QueueItem {
  key: string;
  count: number;
  href: string;
}

export interface MonthlyReport {
  month: string;
  label: string;
  new_members: number;
  new_members_prev: number;
  growth_percent: number | null;
  total_members: number;
  new_by_role: Record<string, number>;
  jobs_posted: number;
  jobs_posted_prev: number;
  jobs_approved: number;
  applications: number;
  events: number;
  event_check_ins: number;
  community_posts: number;
  tests_passed: number;
  freelance_done: number;
  daily_signups: Array<{ day: string; count: number }>;
  top_fields: Array<{ field: string; count: number }>;
  top_cities: Array<{ city: string; count: number }>;
}

export const adminOpsApi = {
  queue: () => request<QueueItem[]>("GET", "/admin/queue"),
  monthly: (month?: string) => request<MonthlyReport>("GET", "/admin/monthly-report", { query: { month } }),
};
