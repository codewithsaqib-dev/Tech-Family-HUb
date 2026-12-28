import type { MetadataRoute } from "next";
import { SITE } from "@/lib/constants";

/** #113: crawl public pages only; dashboards, admin and account pages stay out of search. */
export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || SITE.url).replace(
    /\/$/,
    "",
  );
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard",
          "/admin",
          "/api/",
          "/login",
          "/forgot-password",
          "/reset-password",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
