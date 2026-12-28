"use client";

import { useAuth } from "@/hooks/useAuth";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { ChangePasswordForm } from "@/components/sections/dashboard/ChangePasswordForm";
import { ChangeEmailCard } from "@/components/sections/dashboard/ChangeEmailCard";
import { DeleteAccountCard } from "@/components/sections/dashboard/DeleteAccountCard";
import { DownloadDataCard } from "@/components/sections/dashboard/DownloadDataCard";
import { SessionsCard } from "@/components/sections/dashboard/SessionsCard";
import { TwoFactorCard } from "@/components/sections/dashboard/TwoFactorCard";

/** #28: account settings for every role. Admin accounts cannot be deleted here. */
export default function SettingsPage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <>
      <DashboardHeader title="Settings" text={`Signed in as ${user.email}`} />
      <div className="space-y-6">
        <TwoFactorCard />
        <SessionsCard />
        <ChangeEmailCard />
        <ChangePasswordForm />
        <DownloadDataCard />
        {user.role !== "admin" && <DeleteAccountCard />}
      </div>
    </>
  );
}
