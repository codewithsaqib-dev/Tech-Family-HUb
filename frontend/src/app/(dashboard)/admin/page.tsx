import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { InsightsCharts } from "@/components/sections/admin/InsightsCharts";
import { StatsCards } from "@/components/sections/admin/StatsCards";
import { ModerationQueue } from "@/components/sections/admin/ModerationQueue";

export default function AdminOverviewPage() {
  return (
    <>
      <DashboardHeader
        title="Admin overview"
        text="Community numbers and what needs your review."
      />
      <ModerationQueue />
      <StatsCards />
      <InsightsCharts />
    </>
  );
}
