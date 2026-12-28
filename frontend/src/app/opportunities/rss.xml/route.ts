import { SITE } from "@/lib/constants";
import { siteUrl } from "@/lib/site";
import { fetchLatestOpportunities } from "@/lib/server-api";

export const revalidate = 600;

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** #125 RSS feed of the newest verified opportunities, for other sites and feed readers. */
export async function GET(): Promise<Response> {
  const base = siteUrl();
  const items = await fetchLatestOpportunities();
  const body = items
    .map(
      (o) => `<item>
<title>${esc(`${o.title} - ${o.company_name}`)}</title>
<link>${base}/opportunities/${o.id}</link>
<guid isPermaLink="true">${base}/opportunities/${o.id}</guid>
<pubDate>${new Date(o.created_at).toUTCString()}</pubDate>
<category>${esc(o.type)}</category>
<description>${esc(`${o.location}. ${o.description.slice(0, 400)}`)}</description>
</item>`,
    )
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(SITE.name)}: verified opportunities</title>
<link>${base}/opportunities</link>
<description>Verified jobs, internships and more from ${esc(SITE.name)}.</description>
<language>en</language>
${body}
</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
