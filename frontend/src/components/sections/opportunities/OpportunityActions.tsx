"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { cn } from "@/lib/cn";
import { ApplyButton } from "@/components/sections/opportunities/ApplyButton";
import type { Opportunity } from "@/types";

/** Apply + Save on the job page. Save state is per member, so it is loaded in the browser. */
export function OpportunityActions({
  opportunity,
}: {
  opportunity: Opportunity;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const [saved, setSaved] = useState(false);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api.opportunities
      .get(opportunity.id)
      .then((o) => {
        setSaved(o.is_saved);
        setApplied(o.has_applied);
      })
      .catch(() => undefined);
  }, [user, opportunity.id]);

  const toggleSave = async () => {
    if (!user) {
      router.push(
        `/login?next=${encodeURIComponent(`/opportunities/${opportunity.id}`)}`,
      );
      return;
    }
    setError(null);
    const next = !saved;
    setSaved(next);
    try {
      await (next
        ? api.opportunities.save(opportunity.id)
        : api.opportunities.unsave(opportunity.id));
    } catch (err) {
      setSaved(!next);
      setError(errorMessage(err));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <ApplyButton key={String(applied)} opportunity={opportunity} applied={applied} />
        <button
          type="button"
          onClick={() => void toggleSave()}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved" : "Save for later"}
          className={cn(
            "btn btn-outline btn-lg w-14 px-0",
            saved && "border-electric/60 text-electric",
          )}
        >
          {saved ? (
            <BookmarkCheck aria-hidden="true" className="h-5 w-5" />
          ) : (
            <Bookmark aria-hidden="true" className="h-5 w-5" />
          )}
        </button>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  );
}
