"use client";

import { useAuth } from "@/hooks/useAuth";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { CommunityCard } from "@/components/sections/dashboard/CommunityCard";
import { ProfileCard } from "@/components/sections/dashboard/ProfileCard";
import { CareerSummaryCard } from "@/components/sections/career/CareerSummaryCard";
import { SavedList } from "@/components/sections/dashboard/SavedList";
import { ApplicationsList } from "@/components/sections/dashboard/ApplicationsList";
import { InviteCard } from "@/components/sections/community/InviteCard";
import {
  FreelanceGlanceCard,
  JobsCard,
  LearningCard,
  ProfessionalCard,
  StreakCard,
  StudentCommunityCard,
  ToolsCard,
} from "@/components/sections/dashboard/RoleCards";

const INTRO: Record<string, string> = {
  student: "Internships, learning and people to grow with.",
  professional: "Jobs at your level, mentoring and your professional work.",
  freelancer: "Client projects, your services and invoices, then jobs.",
};

/** Fix List 2 #20: Student, Professional and Freelancer each get their own overview. "Connect with us" sits in
 *  the right-hand column (at the top on phones) so it is easy to find. */
export default function MemberDashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  const role = user.role;

  const main =
    role === "freelancer" ? (
      <>
        <FreelanceGlanceCard />
        <CareerSummaryCard />
        <JobsCard user={user} focus="freelance" />
        <ToolsCard />
        <ApplicationsList />
      </>
    ) : role === "professional" ? (
      <>
        <CareerSummaryCard />
        <JobsCard user={user} focus="level" />
        <ProfessionalCard />
        <ToolsCard />
        <ApplicationsList />
        <SavedList />
      </>
    ) : (
      <>
        <CareerSummaryCard />
        <JobsCard user={user} focus="entry" />
        <LearningCard />
        <StudentCommunityCard user={user} />
        <ToolsCard />
        <ApplicationsList />
        <SavedList />
      </>
    );

  return (
    <>
      <DashboardHeader
        title={`Welcome, ${user.full_name.split(" ")[0]}`}
        text={INTRO[role] ?? INTRO.student}
        action={
          <ButtonLink href={role === "freelancer" ? "/freelance" : "/opportunities"} variant="outline" size="sm">
            {role === "freelancer" ? "Find client work" : "Browse opportunities"}
          </ButtonLink>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <aside className="order-first space-y-6 xl:order-last" aria-label="Community and streak">
          <CommunityCard compact />
          <StreakCard />
          <InviteCard />
        </aside>
        <div className="min-w-0 space-y-6">
          {main}
          <ProfileCard user={user} />
        </div>
      </div>
    </>
  );
}
