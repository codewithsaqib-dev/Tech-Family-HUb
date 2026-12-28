import Script from "next/script";

/** #116 optional privacy-friendly visitor counts (Umami: no cookies, no personal data).
 * Set NEXT_PUBLIC_UMAMI_SRC (e.g. https://analytics.example.com/script.js) and NEXT_PUBLIC_UMAMI_WEBSITE_ID. */
export function Analytics() {
  const src = process.env.NEXT_PUBLIC_UMAMI_SRC;
  const id = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;
  if (!src || !id || !src.startsWith("https://")) return null;
  return <Script src={src} data-website-id={id} data-do-not-track="true" strategy="afterInteractive" />;
}
