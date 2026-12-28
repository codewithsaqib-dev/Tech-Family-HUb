import { request } from "@/lib/api";
import type { Attempt, OwnTest, TestDetail, TestFull, TestPayload, TestResult, TestSummary } from "@/types/phase3";

const enc = encodeURIComponent;

export const testsApi = {
  forJobs: () => request<TestSummary[]>("GET", "/tests/for-jobs"),
  list: (skill?: string, level?: string) => request<TestFull[]>("GET", "/tests", { query: { skill, level } }),
  get: (id: string) => request<TestDetail>("GET", `/tests/${enc(id)}`),
  start: (id: string) => request<Attempt>("POST", `/tests/${enc(id)}/start`),
  submit: (attemptId: string, answers: Array<number | null>) =>
    request<TestResult>("POST", `/tests/attempts/${enc(attemptId)}/submit`, { body: { answers } }),
  results: () => request<TestResult[]>("GET", "/tests/results"),
  mine: () => request<OwnTest[]>("GET", "/tests/mine"),
  create: (data: TestPayload) => request<OwnTest>("POST", "/tests", { body: data }),
  update: (id: string, data: TestPayload) => request<OwnTest>("PUT", `/tests/${enc(id)}`, { body: data }),
  remove: (id: string) => request<void>("DELETE", `/tests/${enc(id)}`),
  adminList: (status = "pending") => request<OwnTest[]>("GET", "/admin/tests", { query: { status } }),
  review: (id: string, action: "approve" | "reject", reason?: string) =>
    request<OwnTest>("PATCH", `/admin/tests/${enc(id)}`, { body: { action, reason: reason ?? null } }),
};
