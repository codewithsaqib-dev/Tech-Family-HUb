"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { FIELDS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type { FieldDef } from "@/lib/formkit";
import { useAuth } from "@/hooks/useAuth";
import type { ClientProjectItem, GigItem, GigOrderItem, ProposalItem } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { FormField } from "@/components/ui/FormField";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PhotoListField } from "@/components/sections/company3/PhotoListField";
import { MessageButton } from "@/components/sections/people/MessageButton";
import { AvailabilityEditor } from "@/components/sections/freelance/AvailabilityEditor";
import { Accordion } from "@/components/ui/Accordion";
import { CLIENT_ROLES, PROJECT_STATUS, WORKER_ROLES, money } from "@/components/sections/freelance/format";
import { GigCard } from "@/components/sections/freelance/GigCard";
import { InvoicesManager } from "@/components/sections/freelance/InvoicesManager";
import { ProjectCard } from "@/components/sections/freelance/ProjectCard";
import { ProjectForm } from "@/components/sections/freelance/ProjectView";
import { ReviewButton } from "@/components/sections/freelance/ReviewButton";

type Tab = "projects" | "proposals" | "gigs" | "orders" | "availability" | "invoices";

/** #95-#100 one place for clients and freelancers. */
export function FreelanceDashboard() {
  const { user } = useAuth();
  const params = useSearchParams();
  if (!user) return <Spinner />;
  const worker = WORKER_ROLES.includes(user.role);
  const client = CLIENT_ROLES.includes(user.role);
  const tabs: Array<[Tab, string]> = [
    ...(client ? ([["projects", "My projects"]] as Array<[Tab, string]>) : []),
    ...(worker ? ([["proposals", "My proposals"], ["gigs", "My services"]] as Array<[Tab, string]>) : []),
    ["orders", "Service requests"],
    ...(worker ? ([["availability", "Availability"], ["invoices", "Invoices"]] as Array<[Tab, string]>) : []),
  ];
  const raw = params.get("tab") as Tab | null;
  const linked: Tab | null = tabs.some(([k]) => k === raw) ? (raw as Tab) : null;
  const isNew = params.get("new") === "1";

  return (
    <>
      <DashboardHeader title="Freelance" text={worker ? "Find client work, sell services and send invoices." : "Post projects and hire members for small jobs."}
        action={<Link href="/freelance" className="btn btn-ghost btn-sm">Open marketplace</Link>} />
      {/* Fix List 2 #19: open-and-close sections instead of a row of tabs. */}
      <Accordion
        storageKey="freelance-dashboard"
        openKey={linked}
        defaultOpen={tabs[0] ? [tabs[0][0]] : []}
        items={tabs.map(([k, l]) => ({
          key: k,
          title: l,
          content: () =>
            k === "projects" ? <MyProjects startNew={isNew && linked === "projects"} />
            : k === "proposals" ? <MyProposals />
            : k === "gigs" ? <MyGigs startNew={isNew && linked === "gigs"} />
            : k === "orders" ? <Orders />
            : k === "availability" ? <AvailabilityEditor />
            : <InvoicesManager />,
        }))}
      />
    </>
  );
}

function MyProjects({ startNew }: { startNew: boolean }) {
  const [items, setItems] = useState<ClientProjectItem[] | null>(null);
  const [adding, setAdding] = useState(startNew);
  const load = () => freelanceApi.projects({ mine: true }).then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, []);
  if (adding) {
    return (
      <Card>
        <h2 className="mb-1 font-heading text-lg font-semibold text-white">Post a project</h2>
        <p className="mb-4 text-sm text-muted">Our team checks each project before it goes live (usually within a day).</p>
        <ProjectForm onSaved={() => { setAdding(false); void load(); }} onCancel={() => setAdding(false)} />
      </Card>
    );
  }
  return (
    <>
      <div className="mb-4 flex justify-end"><Button size="sm" onClick={() => setAdding(true)}><Plus aria-hidden="true" className="h-4 w-4" /> Post a project</Button></div>
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">You have not posted a project yet.</p> : (
        <ul className="grid gap-4 md:grid-cols-2">{items.map((p) => <li key={p.id}><ProjectCard p={p} showStatus /></li>)}</ul>
      )}
    </>
  );
}

function MyProposals() {
  const [items, setItems] = useState<ProposalItem[] | null>(null);
  useEffect(() => { freelanceApi.myProposals().then(setItems).catch(() => setItems([])); }, []);
  if (!items) return <Spinner />;
  if (!items.length) return <p className="text-sm text-muted">No proposals yet. <Link href="/freelance" className="text-link">Browse client projects</Link>.</p>;
  return (
    <ul className="space-y-3">
      {items.map((r) => (
        <li key={r.id}>
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-white"><Link href={`/freelance/projects/${r.project_id}`} className="hover:underline">{r.project_title}</Link></p>
              <p className="text-xs text-muted">{money(r.price)} · {r.days} days · sent {formatDate(r.created_at)}{r.project_status ? ` · project ${PROJECT_STATUS[r.project_status].label.toLowerCase()}` : ""}</p>
            </div>
            <Badge tone={r.status === "accepted" ? "success" : r.status === "declined" || r.status === "withdrawn" ? "danger" : "blue"}>{r.status}</Badge>
          </Card>
        </li>
      ))}
    </ul>
  );
}

const GIG_FIELDS: FieldDef[] = [
  { name: "title", label: "Service title (e.g. I will design your logo)", type: "text", required: true, min: 8, max: 120, span: 2 },
  { name: "description", label: "What you do and what the client gets", type: "textarea", required: true, min: 30, max: 6000, rows: 6 },
  { name: "price", label: "Price (Rs)", type: "number", required: true, min: 1, max: 100000000 },
  { name: "delivery_days", label: "Delivery (days)", type: "number", required: true, min: 1, max: 180 },
  { name: "field", label: "Field", type: "select", options: [...FIELDS] },
  { name: "includes", label: "What's included", type: "tags", maxItems: 12, hint: "e.g. 3 ideas, source files" },
  { name: "tags", label: "Tags", type: "tags", maxItems: 10 },
  { name: "status", label: "Status", type: "select", required: true, options: [{ value: "active", label: "Active" }, { value: "paused", label: "Paused" }] },
];

function MyGigs({ startNew }: { startNew: boolean }) {
  const [items, setItems] = useState<GigItem[] | null>(null);
  const [editing, setEditing] = useState<GigItem | "new" | null>(startNew ? "new" : null);
  const [images, setImages] = useState<string[]>([]);
  const load = () => freelanceApi.myGigs().then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, []);
  useEffect(() => { setImages(editing && editing !== "new" ? editing.image_ids : []); }, [editing]);

  if (editing) {
    return (
      <Card>
        <h2 className="mb-4 font-heading text-lg font-semibold text-white">{editing === "new" ? "Offer a service" : `Edit: ${editing.title}`}</h2>
        <FormField id="gig-imgs" label="Sample work pictures (up to 6)" className="mb-5">
          <PhotoListField id="gig-imgs" kind="showcase" value={images} max={6} onChange={setImages} />
        </FormField>
        <FieldsForm idPrefix="gig" fields={GIG_FIELDS} submitLabel="Save service" onCancel={() => setEditing(null)}
          initial={editing === "new" ? { status: "active" } : (editing as unknown as Record<string, unknown>)}
          onSubmit={async (v) => {
            const body = { ...v, price: Number(v.price), delivery_days: Number(v.delivery_days), image_ids: images };
            if (editing === "new") await freelanceApi.createGig(body);
            else await freelanceApi.updateGig(editing.id, body);
            setEditing(null);
            void load();
          }} />
      </Card>
    );
  }
  return (
    <>
      <div className="mb-4 flex justify-end"><Button size="sm" onClick={() => setEditing("new")}><Plus aria-hidden="true" className="h-4 w-4" /> New service</Button></div>
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">List what you can do for a fixed price, e.g. &ldquo;Landing page for Rs 15,000&rdquo;.</p> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {items.map((g) => (
            <li key={g.id} className="space-y-2">
              <GigCard g={g} showStatus />
              {g.status !== "hidden" && <Button size="sm" variant="outline" onClick={() => setEditing(g)}>Edit</Button>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const ORDER_TONE: Record<GigOrderItem["status"], "blue" | "success" | "danger" | "verified"> = {
  requested: "blue", accepted: "verified", declined: "danger", completed: "success", cancelled: "danger",
};

function Orders() {
  const [items, setItems] = useState<GigOrderItem[] | null>(null);
  const load = () => freelanceApi.orders().then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, []);
  if (!items) return <Spinner />;
  if (!items.length) return <p className="text-sm text-muted">No service requests yet.</p>;
  const act = async (id: string, action: "accept" | "decline" | "complete" | "cancel") => {
    if ((action === "cancel" || action === "decline") && !window.confirm("Are you sure?")) return;
    await freelanceApi.orderAction(id, action);
    void load();
  };
  return (
    <ul className="space-y-3">
      {items.map((o) => {
        const other = o.i_am === "client" ? o.freelancer : o.client;
        return (
          <li key={o.id}>
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-white"><Link href={`/freelance/gigs/${o.gig_id}`} className="hover:underline">{o.gig_title}</Link></p>
                  <p className="text-xs text-muted">{o.i_am === "client" ? "You asked" : "Asked by"} {o.i_am === "client" ? o.freelancer.full_name : o.client.full_name} · {money(o.price)} · {formatDate(o.created_at)}</p>
                </div>
                <Badge tone={ORDER_TONE[o.status]}>{o.status}</Badge>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm text-ink">{o.message}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <MessageButton userId={other.id} name={other.full_name} label="Message" anyone />
                {o.i_am === "freelancer" && o.status === "requested" && <><Button size="sm" onClick={() => act(o.id, "accept")}>Accept</Button><Button size="sm" variant="ghost" onClick={() => act(o.id, "decline")}>Decline</Button></>}
                {o.i_am === "client" && o.status === "accepted" && <Button size="sm" onClick={() => act(o.id, "complete")}>Mark as done</Button>}
                {(o.status === "requested" || o.status === "accepted") && <Button size="sm" variant="ghost" onClick={() => act(o.id, "cancel")}>Cancel</Button>}
                {o.status === "completed" && !o.reviewed_by_me && <ReviewButton target={{ order_id: o.id }} name={other.full_name} onDone={load} />}
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
