import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { AnnouncementManager } from "@/components/sections/admin/AnnouncementManager";

export default function AdminAnnouncementsPage() {
  return (
    <>
      <DashboardHeader
        title="Announcement bar"
        text="Short messages shown at the top of every public page, e.g. an upcoming session. Several live ones run one after another like a news ticker. Visitors can pause or close it."
      />
      <AnnouncementManager />
    </>
  );
}
