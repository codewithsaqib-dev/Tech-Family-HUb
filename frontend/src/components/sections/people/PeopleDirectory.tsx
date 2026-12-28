"use client";

import { useCallback, useState } from "react";
import { Search, Users } from "lucide-react";
import { peopleApi } from "@/lib/endpoints/career";
import { FIELDS } from "@/lib/constants";
import { WORK_STATUS } from "@/lib/career";
import { useDebounce } from "@/hooks/useDebounce";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import type { PeopleQuery, PersonCard } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { PersonCardView } from "@/components/sections/people/PersonCardView";

const ROLES = [
  { value: "student", label: "Students" },
  { value: "professional", label: "Professionals" },
  { value: "freelancer", label: "Freelancers" },
  { value: "client", label: "Clients" },
];

/** #11 members directory / #25 Find Talent / #61 alumni (institution filter). */
export function PeopleDirectory({ institution }: { institution?: string }) {
  const [q, setQ] = useState("");
  const [field, setField] = useState("");
  const [city, setCity] = useState("");
  const [skill, setSkill] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const dq = useDebounce(q, 350);
  const dcity = useDebounce(city, 350);
  const dskill = useDebounce(skill, 350);

  const fetchPage = useCallback(
    (cursor: string | null) => {
      const query: PeopleQuery = { q: dq, field, city: dcity, skill: dskill, role, work_status: status, institution, cursor };
      return peopleApi.list(query);
    },
    [dq, field, dcity, dskill, role, status, institution],
  );
  const { items, loading, loadingMore, error, hasMore, loadMore } = usePaginatedList<PersonCard>(fetchPage);

  return (
    <div>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <label htmlFor="p-q" className="sr-only">Search by name or headline</label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input id="p-q" className="pl-10" placeholder="Search by name or headline" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Input id="p-skill" aria-label="Skill" placeholder="Skill, e.g. React" value={skill} onChange={(e) => setSkill(e.target.value)} />
        <Input id="p-city" aria-label="City" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
        <Select id="p-field" aria-label="Field" value={field} onChange={(e) => setField(e.target.value)} options={FIELDS} placeholder="All fields" />
        <Select id="p-role" aria-label="Member type" value={role} onChange={(e) => setRole(e.target.value)} options={ROLES} placeholder="Everyone" />
        <Select id="p-status" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} options={WORK_STATUS} placeholder="Any status" />
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {loading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState icon={Users} title="No members found" text="Try fewer filters. Only members who chose to be listed appear here." />
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <li key={p.username}>
                <PersonCardView p={p} />
              </li>
            ))}
          </ul>
          {hasMore && (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" onClick={loadMore} loading={loadingMore}>Show more</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
