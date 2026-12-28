"use client";

import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { TeamManager } from "@/components/sections/admin/TeamManager";

export default function AdminTeamPage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <DashboardHeader
        title="Team, roles & permissions"
        text="Add anyone who helps run the website (admins, managers, salesmen, moderators...), give each a role you name yourself, and tick exactly what they may do."
      />
      {user.is_super_admin ? (
        <TeamManager />
      ) : (
        <Alert tone="error">Only the Super Admin can manage the team and its roles.</Alert>
      )}
    </>
  );
}
