"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellPlus } from "lucide-react";
import { jobsApi } from "@/lib/endpoints/jobs";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { OpportunityFilters } from "@/hooks/useOpportunities";
import { Button } from "@/components/ui/Button";

/** #68: save the current filters; with alerts on, matching new jobs appear in the bell. */
export function SaveSearchButton({ filters }: { filters: OpportunityFilters }) {
  const { user } = useAuth();
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const empty = !filters.q && filters.type === "all" && filters.field === "all" && filters.mode === "all" && !filters.city;
  if (empty) return null;

  const save = async () => {
    if (!user) return router.push("/login?next=/opportunities");
    const name = window.prompt("Name this search", [filters.q, filters.city, filters.type !== "all" ? filters.type : ""].filter(Boolean).join(", ") || "My search");
    if (!name) return;
    try {
      await jobsApi.addSearch(name.slice(0, 80), {
        q: filters.q || null,
        type: filters.type === "all" ? null : filters.type,
        field: filters.field === "all" ? null : filters.field,
        work_mode: filters.mode === "all" || filters.mode === "abroad" ? null : filters.mode,
        abroad: filters.mode === "abroad" ? true : null,
        city: filters.city || null,
      });
      setMsg("Saved. New matching jobs will show in your notifications.");
    } catch (err) {
      setMsg(errorMessage(err));
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm" variant="outline" onClick={save}>
        <BellPlus aria-hidden="true" className="h-4 w-4" /> Save this search
      </Button>
      {msg && <span role="status" className="text-xs text-muted">{msg}</span>}
    </div>
  );
}
