import { SITE } from "@/lib/constants";

/** Absolute site address for links in feeds and structured data. */
export const siteUrl = (): string => (process.env.NEXT_PUBLIC_SITE_URL || SITE.url).replace(/\/$/, "");
