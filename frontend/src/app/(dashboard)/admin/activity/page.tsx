"use client";

import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { ActivityLog } from "@/components/sections/admin/ActivityLog";

export default function AdminActivityPage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <DashboardHeader
        title="Activity log"
        text="Every admin action, with who did it and when."
      />
      {user.is_super_admin ? (
        <ActivityLog />
      ) : (
        <Alert tone="error">
          Only the Super Admin can see the activity log.
        </Alert>
      )}
    </>
  );
}
