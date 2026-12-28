"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { StatusBadge } from "@/components/sections/dashboard/StatusBadge";
import { OpportunityForm } from "@/components/sections/companies/OpportunityForm";
import type { OwnedOpportunity } from "@/types";

/** #22: a company edits its own post. Saving sends it back to the admin queue. */
export default function EditOpportunityPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [post, setPost] = useState<OwnedOpportunity | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.opportunities
      .getMine(id)
      .then((o) => !cancelled && setPost(o))
      .catch((err: unknown) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!user) return null;

  return (
    <>
      <DashboardHeader
        title="Edit opportunity"
        text="Change anything and save. Your post goes back to our team for review before it is public again."
      />
      {error && <Alert tone="error">{error}</Alert>}
      {!post && !error && <div className="skeleton h-96 rounded-card" />}
      {post && (
        <div className="space-y-4">
          <p className="flex items-center gap-2 text-sm text-muted">
            Current status: <StatusBadge status={post.status} />
          </p>
          {post.status === "rejected" && post.reject_reason && (
            <Alert tone="error">Rejected because: {post.reject_reason}</Alert>
          )}
          <Card>
            <OpportunityForm
              initial={post}
              onSaved={() => router.push("/dashboard/company")}
            />
          </Card>
        </div>
      )}
    </>
  );
}
