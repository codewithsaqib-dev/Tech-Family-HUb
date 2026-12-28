"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import { adminExtraApi } from "@/lib/endpoints/fixlist2";
import type { AdminOpportunity } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { OpportunityForm } from "@/components/sections/companies/OpportunityForm";

/** Fix List 2 #2: an admin with "Edit" corrects a post (typo, wrong link). Its status stays the same. */
export default function AdminEditOpportunityPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [post, setPost] = useState<AdminOpportunity | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // The post is in one of the status lists; look through them.
    (async () => {
      for (const s of ["pending", "approved", "rejected", "expired", "closed"] as const) {
        let cursor: string | null = null;
        do {
          const page = await api.admin.opportunities(s, cursor);
          const found = page.items.find((o) => o.id === id);
          if (found) return setPost(found);
          cursor = page.next_cursor;
        } while (cursor);
      }
      setError("Opportunity not found.");
    })().catch((e) => setError(errorMessage(e)));
  }, [id]);

  return (
    <>
      <DashboardHeader title="Edit opportunity" text="Correct the post. Its status (live, pending...) stays the same." />
      {error && <Alert tone="error">{error}</Alert>}
      {!post && !error && <div className="skeleton h-96 rounded-card" />}
      {post && (
        <Card>
          <OpportunityForm
            initial={post}
            saveWith={(payload) => adminExtraApi.editOpportunity(post.id, payload)}
            onSaved={() => router.push("/admin/opportunities")}
          />
        </Card>
      )}
    </>
  );
}
