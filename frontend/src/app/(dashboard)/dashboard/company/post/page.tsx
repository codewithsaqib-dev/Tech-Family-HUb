"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { OpportunityForm } from "@/components/sections/companies/OpportunityForm";

export default function PostOpportunityPage() {
  const router = useRouter();
  const { user } = useAuth();
  if (!user) return null;

  return (
    <>
      <DashboardHeader
        title="Post an opportunity"
        text="Free to post. Our team reviews it within 24-48 hours."
      />
      {user.status !== "active" ? (
        <Alert tone="info">
          Your account is awaiting admin verification. You can post once it is
          approved.
        </Alert>
      ) : (
        <Card>
          <OpportunityForm
            returnTo="/dashboard/company/post"
            onCreated={() => router.push("/dashboard/company")}
          />
        </Card>
      )}
    </>
  );
}
