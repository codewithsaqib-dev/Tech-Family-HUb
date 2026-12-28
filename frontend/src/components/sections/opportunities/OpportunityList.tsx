"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SearchX } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { DEFAULT_FILTERS, useOpportunities } from "@/hooks/useOpportunities";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Stagger } from "@/components/motion/Stagger";
import { StaggerItem } from "@/components/motion/StaggerItem";
import { OpportunityCard } from "@/components/sections/opportunities/OpportunityCard";
import { OpportunityFilters } from "@/components/sections/opportunities/OpportunityFilters";
import { FeaturedJobs } from "@/components/sections/opportunities/FeaturedJobs";
import { SaveSearchButton } from "@/components/sections/opportunities/SaveSearchButton";
import type { Opportunity } from "@/types";

export function OpportunityList() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    items,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    filters,
    updateFilters,
    toggleSave,
  } = useOpportunities();
  const [actionError, setActionError] = useState<string | null>(null);

  // Links from the jobs map: /opportunities?city=Peshawar
  useEffect(() => {
    const city = new URLSearchParams(window.location.search).get("city");
    if (city) updateFilters({ city: city.slice(0, 80) });
  }, [updateFilters]);

  const handleSave = async (o: Opportunity) => {
    if (!user) {
      router.push("/login?next=/opportunities");
      return;
    }
    setActionError(null);
    try {
      await toggleSave(o);
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  const handleApply = (o: Opportunity) => {
    void o;
  };

  return (
    <section aria-label="Opportunities" className="container pb-12">
      <FeaturedJobs />
      <OpportunityFilters filters={filters} onChange={updateFilters} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <SaveSearchButton filters={filters} />
        <div className="flex gap-4 text-sm">
          <Link href="/opportunities/map" className="text-link">Jobs map</Link>
          <Link href="/companies" className="text-link">Companies</Link>
          <a href="/opportunities/rss.xml" className="text-link">RSS feed</a>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {loading
          ? "Loading opportunities"
          : `${items.length} opportunities shown`}
      </p>

      {(error || actionError) && (
        <Alert tone="error" className="mt-6">
          {error ?? actionError}
        </Alert>
      )}

      {loading ? (
        <div
          className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-hidden="true"
        >
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-[230px] rounded-card" />
          ))}
        </div>
      ) : items.length === 0 && !error ? (
        <div className="mt-8">
          <EmptyState
            icon={SearchX}
            title="No opportunities match your filters"
            text="Try another field or type, or clear the search."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => updateFilters(DEFAULT_FILTERS)}
              >
                Clear filters
              </Button>
            }
          />
        </div>
      ) : (
        <Stagger
          as="ul"
          key={JSON.stringify(filters)}
          className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((o) => (
            <StaggerItem as="li" key={o.id}>
              <OpportunityCard
                opportunity={o}
                onApply={handleApply}
                onToggleSave={handleSave}
              />
            </StaggerItem>
          ))}
        </Stagger>
      )}

      {hasMore && !loading && (
        <div className="mt-8 flex justify-center">
          <Button
            variant="outline"
            onClick={() => void loadMore()}
            loading={loadingMore}
            className="rounded-full px-6 text-[13px]"
          >
            Load more opportunities
          </Button>
        </div>
      )}
    </section>
  );
}
