"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, MapPin, Users } from "lucide-react";
import { communityApi } from "@/lib/endpoints/community";
import { useAuth } from "@/hooks/useAuth";
import type { GroupItem } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";

export const GROUP_KIND: Record<string, string> = { study: "Study group", chapter: "City chapter", circle: "Circle" };

/** #81 study groups, #87 city chapters, #91 Women in Tech circle. */
export function GroupsList() {
  const { user } = useAuth();
  const [kind, setKind] = useState<string>("");
  const [items, setItems] = useState<GroupItem[] | null>(null);
  const [creating, setCreating] = useState(false);
  const load = () => communityApi.groups(kind || undefined).then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const admin = user?.role === "admin";

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[["", "All"], ["study", "Study groups"], ["chapter", "City chapters"], ["circle", "Circles"]].map(([v, l]) => (
            <Chip key={v} active={kind === v} onClick={() => setKind(v!)}>{l}</Chip>
          ))}
        </div>
        {user && user.role !== "company" && <Button size="sm" onClick={() => setCreating(true)}>{admin ? "Create group" : "Start a study group"}</Button>}
      </div>
      {!items ? <Spinner /> : items.length === 0 ? <EmptyState icon={Users} title="No groups yet" text="Start a study group for a topic you are learning." /> : (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((g) => (
            <li key={g.id}>
              <Card lift className="flex h-full flex-col">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="blue">{GROUP_KIND[g.kind]}</Badge>
                  {g.is_private && <Badge><Lock aria-hidden="true" className="mr-1 inline h-3 w-3" />Private</Badge>}
                  {g.my_status === "active" && <Badge tone="success">Joined</Badge>}
                  {g.my_status === "pending" && <Badge>Requested</Badge>}
                </div>
                <h2 className="mt-2 font-heading font-semibold text-white"><Link href={`/community/groups/${g.slug}`} className="hover:underline">{g.name}</Link></h2>
                <p className="mt-1 line-clamp-3 text-sm text-ink">{g.description}</p>
                <p className="mt-auto inline-flex items-center gap-3 pt-3 text-xs text-muted">
                  <span className="inline-flex items-center gap-1"><Users aria-hidden="true" className="h-3.5 w-3.5" />{g.members}</span>
                  {g.city && <span className="inline-flex items-center gap-1"><MapPin aria-hidden="true" className="h-3.5 w-3.5" />{g.city}</span>}
                  {g.lead && <span>Lead: {g.lead.full_name}</span>}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Modal open={creating} title={admin ? "Create group" : "Start a study group"} onClose={() => setCreating(false)} wide>
        <FieldsForm idPrefix="ng"
          fields={[
            ...(admin ? [{ name: "kind", label: "Type", type: "select" as const, required: true, options: [{ value: "study", label: "Study group" }, { value: "chapter", label: "City chapter" }, { value: "circle", label: "Circle (e.g. Women in Tech)" }] }] : []),
            { name: "name", label: "Name", type: "text", required: true, max: 120 },
            { name: "slug", label: "Link name", type: "text", required: true, max: 60, hint: "e.g. learning-react" },
            { name: "description", label: "What is this group about?", type: "textarea", required: true, max: 3000 },
            { name: "topic", label: "Topic", type: "text", max: 80 },
            { name: "city", label: "City", type: "text", max: 80 },
            { name: "meet_link", label: "Google Meet link (members only)", type: "url", max: 300 },
            { name: "schedule", label: "When do you meet?", type: "text", max: 200, placeholder: "Saturdays 8 pm" },
            { name: "is_private", label: "Private (only members see posts)", type: "checkbox" },
            { name: "requires_approval", label: "Approve each join request", type: "checkbox" },
          ]}
          initial={{ kind: "study" }}
          onSubmit={async (v) => {
            const g = await communityApi.createGroup({ ...v, kind: v.kind ?? "study", slug: String(v.slug).toLowerCase() });
            setCreating(false);
            window.location.href = `/community/groups/${g.slug}`;
          }}
          onCancel={() => setCreating(false)} />
      </Modal>
    </>
  );
}
