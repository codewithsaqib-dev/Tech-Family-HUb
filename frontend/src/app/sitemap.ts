import type { MetadataRoute } from "next";
import { SITE } from "@/lib/constants";
import { fetchSitemapItems } from "@/lib/server-api";

/** #113: public pages plus every live job page. Rebuilt at most every 10 minutes. */
export const revalidate = 600;

const STATIC_PAGES: ReadonlyArray<{
  path: string;
  priority: number;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
}> = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/opportunities", priority: 0.9, changeFrequency: "daily" },
  { path: "/for-companies", priority: 0.8, changeFrequency: "monthly" },
  { path: "/community", priority: 0.8, changeFrequency: "daily" },
  { path: "/learn", priority: 0.8, changeFrequency: "weekly" },
  { path: "/events", priority: 0.8, changeFrequency: "weekly" },
  { path: "/companies", priority: 0.7, changeFrequency: "weekly" },
  { path: "/people", priority: 0.6, changeFrequency: "daily" },
  { path: "/tests", priority: 0.6, changeFrequency: "weekly" },
  { path: "/partners", priority: 0.5, changeFrequency: "monthly" },
  { path: "/freelance", priority: 0.7, changeFrequency: "daily" },
  { path: "/about", priority: 0.7, changeFrequency: "monthly" },
  { path: "/join", priority: 0.7, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
  { path: "/faq", priority: 0.5, changeFrequency: "monthly" },
  { path: "/stay-safe", priority: 0.5, changeFrequency: "yearly" },
  { path: "/guidelines", priority: 0.4, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  // Fix List 2
  { path: "/scam-check", priority: 0.6, changeFrequency: "monthly" },
  { path: "/interviews", priority: 0.6, changeFrequency: "daily" },
  { path: "/universities", priority: 0.5, changeFrequency: "weekly" },
  { path: "/events/map", priority: 0.6, changeFrequency: "daily" },
  { path: "/support", priority: 0.4, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || SITE.url).replace(
    /\/$/,
    "",
  );
  const jobs = (await fetchSitemapItems()) ?? [];
  return [
    ...STATIC_PAGES.map((p) => ({
      url: `${base}${p.path}`,
      changeFrequency: p.changeFrequency,
      priority: p.priority,
    })),
    ...jobs.map((j) => ({
      url: `${base}/opportunities/${j.id}`,
      lastModified: new Date(j.updated_at),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
