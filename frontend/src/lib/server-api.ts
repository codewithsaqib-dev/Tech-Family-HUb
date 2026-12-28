/**
 * Server-side reads for pages that need data before HTML is sent (job page metadata, sitemap).
 * Runs only on the Next.js server and calls FastAPI directly; the browser keeps using lib/api.ts.
 */
import "server-only";
import type { Opportunity } from "@/types";

const API = `${process.env.API_PROXY_TARGET || "http://localhost:8000"}/api/v1`;

async function get<T>(path: string, revalidate: number): Promise<T | null> {
  try {
    const res = await fetch(`${API}${path}`, {
      next: { revalidate },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null; // API down: pages fall back gracefully
  }
}

export function fetchOpportunity(id: string): Promise<Opportunity | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Promise.resolve(null);
  return get<Opportunity>(`/opportunities/${id}`, 60);
}

export function fetchSitemapItems(): Promise<Array<{
  id: string;
  updated_at: string;
}> | null> {
  return get(`/opportunities/sitemap`, 600);
}

export function fetchPublicProfile(
  username: string,
): Promise<import("@/types/career").PublicProfile | null> {
  if (!/^[a-z0-9-]{3,30}$/i.test(username)) return Promise.resolve(null);
  return get(`/people/${username}?count=false`, 300);
}

/** Newest live opportunities for the RSS feed (#125). */
export async function fetchLatestOpportunities(): Promise<import("@/types").Opportunity[]> {
  const page = await get<import("@/types").Page<import("@/types").Opportunity>>("/opportunities?limit=50", 600);
  return page?.items ?? [];
}

/** #106 site texts edited in the admin panel. */
export function fetchSiteSettings(): Promise<import("@/types/phase3").SiteSettings | null> {
  return get("/site", 60);
}

export function fetchContent(kind: string, slug: string): Promise<import("@/types/phase3").ContentItem | null> {
  if (!/^[a-z0-9-]{2,120}$/i.test(slug)) return Promise.resolve(null);
  return get(`/content/${kind}/${slug}`, 300);
}

export async function fetchContentList(kind: string): Promise<import("@/types/phase3").ContentItem[]> {
  return (await get<import("@/types/phase3").ContentItem[]>(`/content?kind=${kind}&limit=100`, 300)) ?? [];
}
