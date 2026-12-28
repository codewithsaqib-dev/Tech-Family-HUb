"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Briefcase, Package } from "lucide-react";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { FIELDS } from "@/lib/constants";
import { useAuth } from "@/hooks/useAuth";
import { useDebounce } from "@/hooks/useDebounce";
import type { ClientProjectItem, GigItem } from "@/types/phase3";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { CLIENT_ROLES, WORKER_ROLES } from "@/components/sections/freelance/format";
import { GigCard } from "@/components/sections/freelance/GigCard";
import { ProjectCard } from "@/components/sections/freelance/ProjectCard";
import { Accordion } from "@/components/ui/Accordion";

/** #95 #97 marketplace: client projects and fixed-price services.
 *  Fix List 2 #19: the two lists are open-and-close sections under shared filters. */
export function FreelanceHub() {
  const params = useSearchParams();
  const linked = params.get("tab") === "services" ? "services" : params.get("tab") === "projects" ? "projects" : null;
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [field, setField] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const dq = useDebounce(q, 300);

  const action = user && CLIENT_ROLES.includes(user.role)
    ? <ButtonLink href="/dashboard/freelance?tab=projects&new=1" size="sm">Post a project</ButtonLink>
    : user && WORKER_ROLES.includes(user.role)
      ? <ButtonLink href="/dashboard/freelance?tab=gigs&new=1" size="sm">Offer a service</ButtonLink>
      : !user ? <ButtonLink href="/join" size="sm">Join to take part</ButtonLink> : null;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-3">
          <Input id="fl-q" aria-label="Search" placeholder="Search projects, services or skills" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select id="fl-field" aria-label="Field" value={field} onChange={(e) => setField(e.target.value)} options={FIELDS} placeholder="All fields" />
          <Select id="fl-price" aria-label="Service budget" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Any service price"
            options={[5000, 10000, 25000, 50000, 100000].map((v) => ({ value: String(v), label: `Services up to Rs ${v.toLocaleString("en-PK")}` }))} />
        </div>
        {action}
      </div>
      <Accordion
        storageKey="freelance-hub"
        openKey={linked}
        defaultOpen={["projects"]}
        items={[
          { key: "projects", title: "Client projects", icon: <Briefcase aria-hidden="true" className="h-5 w-5 text-electric" />,
            content: () => <ProjectsList q={dq} field={field} /> },
          { key: "services", title: "Services", icon: <Package aria-hidden="true" className="h-5 w-5 text-electric" />,
            content: () => <GigsList q={dq} field={field} maxPrice={maxPrice} /> },
        ]}
      />
      <p className="mt-8 text-xs text-muted">Payments happen directly between client and freelancer. Never pay before you agree on the work. <Link href="/stay-safe" className="text-link">Stay safe</Link></p>
    </>
  );
}

function ProjectsList({ q, field }: { q: string; field: string }) {
  const [projects, setProjects] = useState<ClientProjectItem[] | null>(null);
  useEffect(() => {
    setProjects(null);
    freelanceApi.projects({ q: q || undefined, field: field || undefined }).then(setProjects).catch(() => setProjects([]));
  }, [q, field]);
  if (!projects) return <Spinner />;
  if (!projects.length) return <EmptyState icon={Briefcase} title="No open projects right now" text="Clients post new projects often. Check again soon." />;
  return <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{projects.map((p) => <li key={p.id}><ProjectCard p={p} /></li>)}</ul>;
}

function GigsList({ q, field, maxPrice }: { q: string; field: string; maxPrice: string }) {
  const [gigs, setGigs] = useState<GigItem[] | null>(null);
  useEffect(() => {
    setGigs(null);
    freelanceApi.gigs({ q: q || undefined, field: field || undefined, max_price: Number(maxPrice) || undefined }).then(setGigs).catch(() => setGigs([]));
  }, [q, field, maxPrice]);
  if (!gigs) return <Spinner />;
  if (!gigs.length) return <EmptyState icon={Package} title="No services yet" text="Members will list their services here." />;
  return <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{gigs.map((g) => <li key={g.id}><GigCard g={g} /></li>)}</ul>;
}
