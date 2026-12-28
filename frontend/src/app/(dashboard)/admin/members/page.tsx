import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { MembersTable } from "@/components/sections/admin/MembersTable";

export default function AdminMembersPage() {
  return (
    <>
      <DashboardHeader
        title="Members"
        text="Personal data is visible to admins only. Exports follow the current filters."
      />
      <MembersTable />
    </>
  );
}
