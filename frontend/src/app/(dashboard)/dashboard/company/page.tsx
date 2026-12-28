"use client";

import { useAuth } from "@/hooks/useAuth";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CommunityCard } from "@/components/sections/dashboard/CommunityCard";
import { ProfileCard } from "@/components/sections/dashboard/ProfileCard";
import { MyPostsTable } from "@/components/sections/dashboard/MyPostsTable";
import { CompanyStatusCard } from "@/components/sections/company3/CompanyStatusCard";
import { canCompany } from "@/lib/auth";

export default function CompanyDashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  const active = user.status === "active";

  return (
    <>
      <DashboardHeader
        title={user.profile?.institution || user.full_name}
        text="Post verified opportunities, follow their review and manage your listings in one place."
        action={
          active && canCompany(user, "jobs.post") ? (
            <ButtonLink href="/dashboard/company/post" size="sm">
              Post an opportunity
            </ButtonLink>
          ) : undefined
        }
      />
      <div className="space-y-6">
        {/* Fix List 2 #18: profile first, then verification (with a percentage). */}
        <CompanyStatusCard />
        {/* Fix List 2 #20: "Connect with us" near the top, where it is noticed. */}
        <CommunityCard compact />
        <ProfileCard user={user} title="Company profile" />
        {canCompany(user, "jobs") || canCompany(user, "applicants") || canCompany(user, "analytics") ? <MyPostsTable /> : null}
      </div>
    </>
  );
}
