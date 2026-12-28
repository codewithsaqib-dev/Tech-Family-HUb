import { request } from "@/lib/api";
import type { ContentItem, ContentKind, RoadmapItem, SiteSettings } from "@/types/phase3";

const enc = encodeURIComponent;

export const contentApi = {
  list: (kind: ContentKind, q: { q?: string; field?: string; tag?: string; level?: string; all?: boolean; offset?: number; limit?: number } = {}) =>
    request<ContentItem[]>("GET", "/content", { query: { kind, ...q } }),
  get: (kind: ContentKind, slug: string) => request<ContentItem>("GET", `/content/${kind}/${enc(slug)}`),
  create: (data: Record<string, unknown>) => request<ContentItem>("POST", "/admin/content", { body: data }),
  update: (id: string, data: Record<string, unknown>) => request<ContentItem>("PUT", `/admin/content/${enc(id)}`, { body: data }),
  remove: (id: string) => request<void>("DELETE", `/admin/content/${enc(id)}`),
  roadmaps: (all = false) => request<RoadmapItem[]>("GET", "/roadmaps", { query: { all } }),
  myRoadmaps: () => request<RoadmapItem[]>("GET", "/roadmaps/mine"),
  roadmap: (slug: string) => request<RoadmapItem>("GET", `/roadmaps/${enc(slug)}`),
  progress: (id: string, done: number[]) => request<RoadmapItem>("PUT", `/roadmaps/${enc(id)}/progress`, { body: { done } }),
  createRoadmap: (data: Record<string, unknown>) => request<RoadmapItem>("POST", "/admin/roadmaps", { body: data }),
  updateRoadmap: (id: string, data: Record<string, unknown>) => request<RoadmapItem>("PUT", `/admin/roadmaps/${enc(id)}`, { body: data }),
  site: () => request<SiteSettings>("GET", "/site"),
  setSite: (key: string, value: Record<string, unknown>) => request<SiteSettings>("PUT", `/admin/site/${enc(key)}`, { body: { value } }),
};
