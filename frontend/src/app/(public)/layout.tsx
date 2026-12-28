import type { ReactNode } from "react";
import { fetchSiteSettings } from "@/lib/server-api";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MaintenanceGate } from "@/components/layout/MaintenanceGate";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const site = await fetchSiteSettings();
  const youtube = site?.youtube?.url && /^https:\/\//.test(site.youtube.url) ? site.youtube.url : undefined;
  return (
    <MaintenanceGate on={Boolean(site?.maintenance?.on)} message={site?.maintenance?.message}>
      <AnnouncementBar />
      <Navbar />
      <main id="main" className="overflow-x-clip">
        {children}
      </main>
      <Footer youtube={youtube} note={site?.footer_note?.text || undefined} />
    </MaintenanceGate>
  );
}
