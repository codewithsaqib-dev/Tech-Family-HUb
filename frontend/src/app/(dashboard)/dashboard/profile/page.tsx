"use client";

import { useAuth } from "@/hooks/useAuth";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { ProfileForm } from "@/components/sections/dashboard/ProfileForm";

export default function EditProfilePage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <>
      <DashboardHeader
        title="Edit profile"
        text="Only admins can see your personal details."
      />
      <ProfileForm user={user} />
    </>
  );
}
