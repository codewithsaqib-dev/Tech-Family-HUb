import { RefCatcher } from "@/components/providers/RefCatcher";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { inter, nastaliq, poppins } from "@/app/fonts";
import { getLang, getPrefs, getTheme } from "@/lib/i18n/server";
import { themeClass } from "@/lib/theme";
import { DICTS } from "@/lib/i18n/dictionaries";
import { prefsClasses } from "@/lib/prefs";
import { LangProvider } from "@/components/providers/LangProvider";
import { ServiceWorker } from "@/components/providers/ServiceWorker";
import { Analytics } from "@/components/providers/Analytics";
import { SITE } from "@/lib/constants";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { BackToTop } from "@/components/ui/BackToTop";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || SITE.url),
  title: {
    default: `${SITE.name} | ${SITE.tagline}`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  icons: { icon: "/favicon.svg", apple: "/icons/icon-192.png" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "black-translucent" },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: `${SITE.name} | ${SITE.tagline}`,
    description: SITE.description,
    url: SITE.url,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0B1120" },
    { media: "(prefers-color-scheme: light)", color: "#F4F6FB" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const lang = getLang();
  const prefs = getPrefs();
  const theme = getTheme();
  return (
    <html
      lang={lang}
      dir={lang === "ur" ? "rtl" : "ltr"}
      className={`${poppins.variable} ${inter.variable} ${nastaliq.variable} ${prefsClasses(prefs)} ${themeClass(theme)}`}
    >
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-tile focus:bg-primary focus:px-4 focus:py-3 focus:text-snow"
        >
          {DICTS[lang].skip}
        </a>
        <MotionProvider calm={prefs.calm || prefs.lowdata}>
          <LangProvider lang={lang} prefs={prefs}>
          <RefCatcher />
          <AuthProvider>{children}</AuthProvider>
          <BackToTop />
          </LangProvider>
          <ServiceWorker />
          <Analytics />
        </MotionProvider>
      </body>
    </html>
  );
}
