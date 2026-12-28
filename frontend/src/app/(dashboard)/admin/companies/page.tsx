import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CompaniesOverview } from "@/components/sections/admin/CompaniesOverview";

export default function AdminCompaniesPage() {
  return (
    <>
      <DashboardHeader
        title="Companies"
        text="Every company with how much of its profile it has filled. Follow up the unfinished ones; approving is your decision."
      />
      <CompaniesOverview />
    </>
  );
}
