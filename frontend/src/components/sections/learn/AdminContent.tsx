"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { contentApi } from "@/lib/endpoints/content";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { ContentItem, ContentKind, RoadmapItem, RoadmapStepItem, SiteSettings } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { Textarea } from "@/components/ui/Textarea";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Accordion } from "@/components/ui/Accordion";
import { CONTENT, EXTRA_KEYS, contentFields } from "@/components/sections/learn/kinds";

type Tab = ContentKind | "roadmaps" | "site";
const TABS: Array<[Tab, string]> = [
  ["site", "Site texts"], ["roadmaps", "Roadmaps"], ["blog", "Blog"], ["resource", "Resources"], ["project_idea", "Project ideas"],
  ["open_source", "Open source"], ["news", "Tech news"], ["partner", "Partners"], ["faq", "FAQ"],
];

/** #106 content management: learning content, roadmaps, partners, FAQ and site texts.
 *  Fix List 2 #19: the sections open and close one under another (no long row of tabs). */
export function AdminContent() {
  return (
    <>
      <DashboardHeader title="Content" text="Edit the website without code." />
      <Accordion
        storageKey="admin-content"
        defaultOpen={["site"]}
        items={TABS.map(([k, l]) => ({
          key: k,
          title: l,
          content: () => (k === "site" ? <SiteEditor /> : k === "roadmaps" ? <RoadmapsAdmin /> : <KindAdmin key={k} kind={k} />),
        }))}
      />
    </>
  );
}

function KindAdmin({ kind }: { kind: ContentKind }) {
  const [items, setItems] = useState<ContentItem[] | null>(null);
  const [editing, setEditing] = useState<ContentItem | "new" | null>(null);
  const load = () => contentApi.list(kind, { all: true, limit: 200 }).then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps

  if (editing) {
    const initial = editing === "new" ? { status: "draft", sort: "0" } : { ...editing, ...editing.extra } as unknown as Record<string, unknown>;
    return (
      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-heading text-lg font-semibold text-white">{editing === "new" ? `New: ${CONTENT[kind].title}` : `Edit: ${editing.title}`}</h2>
          <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>Back</Button>
        </div>
        <FieldsForm idPrefix={`ct-${kind}`} fields={contentFields(kind)} initial={initial} submitLabel="Save"
          onSubmit={async (v) => {
            const extra: Record<string, unknown> = {};
            const body: Record<string, unknown> = { kind };
            for (const [k, val] of Object.entries(v)) {
              if (EXTRA_KEYS.includes(k)) { if (val !== null && val !== "") extra[k] = val; } else body[k] = val;
            }
            body.extra = extra;
            body.sort = Number(body.sort ?? 0) || 0;
            if (editing === "new") await contentApi.create(body);
            else await contentApi.update(editing.id, body);
            setEditing(null);
            void load();
          }} />
      </Card>
    );
  }
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{CONTENT[kind].text}</p>
        <Button size="sm" onClick={() => setEditing("new")}><Plus aria-hidden="true" className="h-4 w-4" /> Add</Button>
      </div>
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">Nothing added yet.</p> : (
        <ul className="space-y-2">
          {items.map((c) => (
            <li key={c.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-white">{c.title} <Badge tone={c.status === "published" ? "success" : undefined}>{c.status}</Badge></p>
                  <p className="text-xs text-muted">/{c.slug}</p>
                </div>
                <div className="flex gap-2">
                  {CONTENT[kind].hasPage && c.status === "published" && <Link href={`/learn/${kind}/${c.slug}`} className="btn btn-ghost btn-sm">View</Link>}
                  <Button size="sm" variant="outline" onClick={() => setEditing(c)}>Edit</Button>
                  <Button size="sm" variant="ghost" aria-label={`Delete ${c.title}`}
                    onClick={async () => { if (window.confirm(`Delete "${c.title}"? This cannot be undone.`)) { await contentApi.remove(c.id); void load(); } }}>
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ---------------- roadmaps ---------------- */

interface StepDraft { title: string; description: string; links: string }
const toDraft = (s: RoadmapStepItem): StepDraft => ({ title: s.title, description: s.description ?? "", links: (s.links ?? []).map((l) => `${l.label} | ${l.url}`).join("\n") });

function RoadmapsAdmin() {
  const [items, setItems] = useState<RoadmapItem[] | null>(null);
  const [editing, setEditing] = useState<RoadmapItem | "new" | null>(null);
  const load = () => contentApi.roadmaps(true).then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, []);
  if (editing) return <RoadmapEditor item={editing === "new" ? null : editing} onDone={() => { setEditing(null); void load(); }} />;
  return (
    <>
      <div className="mb-4 flex justify-end"><Button size="sm" onClick={() => setEditing("new")}><Plus aria-hidden="true" className="h-4 w-4" /> New roadmap</Button></div>
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">No roadmaps yet.</p> : (
        <ul className="space-y-2">
          {items.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-white">{r.title} <Badge tone={r.status === "published" ? "success" : undefined}>{r.status}</Badge></p>
                  <p className="text-xs text-muted">{r.steps.length} steps · {r.learners} learners</p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/learn/roadmaps/${r.slug}`} className="btn btn-ghost btn-sm">View</Link>
                  <Button size="sm" variant="outline" onClick={() => setEditing(r)}>Edit</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function RoadmapEditor({ item, onDone }: { item: RoadmapItem | null; onDone: () => void }) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [published, setPublished] = useState(item?.status === "published");
  const [steps, setSteps] = useState<StepDraft[]>(item ? item.steps.map(toDraft) : [{ title: "", description: "", links: "" }]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setStep = (i: number, patch: Partial<StepDraft>) => setSteps(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[i], next[j]] = [next[j] as StepDraft, next[i] as StepDraft];
    setSteps(next);
  };
  const save = async () => {
    setError(null);
    const body = {
      title, slug: slug.toLowerCase().trim(), description, status: published ? "published" : "draft", sort: item?.sort ?? 0,
      steps: steps.filter((s) => s.title.trim()).map((s) => ({
        title: s.title.trim(), description: s.description.trim() || null,
        links: s.links.split("\n").map((line) => line.split("|").map((x) => x.trim())).filter((p) => p.length === 2 && p[0] && p[1]?.startsWith("https://")).map(([label, url]) => ({ label, url })),
      })),
    };
    setSaving(true);
    try {
      if (item) await contentApi.updateRoadmap(item.id, body);
      else await contentApi.createRoadmap(body);
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-lg font-semibold text-white">{item ? `Edit: ${item.title}` : "New roadmap"}</h2>
        <Button variant="ghost" size="sm" onClick={onDone}>Back</Button>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="rm-title" label="Title" required><Input id="rm-title" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} /></FormField>
        <FormField id="rm-slug" label="Link name" required hint="e.g. frontend-developer"><Input id="rm-slug" value={slug} maxLength={80} onChange={(e) => setSlug(e.target.value)} /></FormField>
      </div>
      <FormField id="rm-desc" label="Who is it for and what will they learn" required><Textarea id="rm-desc" rows={3} value={description} maxLength={3000} onChange={(e) => setDescription(e.target.value)} /></FormField>
      <h3 className="font-semibold text-white">Steps</h3>
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={i} className="rounded-tile border border-line p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-sm text-muted">Step {i + 1}</span>
              <div className="flex gap-1">
                <Button type="button" size="sm" variant="ghost" onClick={() => move(i, -1)} aria-label={`Move step ${i + 1} up`}>↑</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => move(i, 1)} aria-label={`Move step ${i + 1} down`}>↓</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setSteps(steps.filter((_, j) => j !== i))} aria-label={`Remove step ${i + 1}`}><Trash2 aria-hidden="true" className="h-4 w-4" /></Button>
              </div>
            </div>
            <div className="grid gap-3">
              <FormField id={`rm-s${i}-t`} label="Step title" required><Input id={`rm-s${i}-t`} value={s.title} maxLength={150} onChange={(e) => setStep(i, { title: e.target.value })} /></FormField>
              <FormField id={`rm-s${i}-d`} label="What to learn"><Textarea id={`rm-s${i}-d`} rows={2} value={s.description} maxLength={2000} onChange={(e) => setStep(i, { description: e.target.value })} /></FormField>
              <FormField id={`rm-s${i}-l`} label="Free links" hint="One per line: Name | https://link"><Textarea id={`rm-s${i}-l`} rows={2} value={s.links} onChange={(e) => setStep(i, { links: e.target.value })} /></FormField>
            </div>
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" size="sm" disabled={steps.length >= 40} onClick={() => setSteps([...steps, { title: "", description: "", links: "" }])}><Plus aria-hidden="true" className="h-4 w-4" /> Add step</Button>
      <Checkbox id="rm-pub" label="Published (visible to everyone)" checked={published} onChange={(e) => setPublished(e.target.checked)} />
      <div><Button onClick={save} loading={saving}>Save roadmap</Button></div>
    </Card>
  );
}

/* ---------------- site settings ---------------- */

function SiteEditor() {
  const [site, setSite] = useState<SiteSettings | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  useEffect(() => { contentApi.site().then(setSite).catch(() => setSite({})); }, []);
  if (!site) return <Spinner />;
  const save = async (key: string, value: Record<string, unknown>) => {
    setMsg(null);
    try {
      setSite(await contentApi.setSite(key, value));
      setMsg({ tone: "success", text: "Saved. Public pages update within a minute." });
    } catch (e) {
      setMsg({ tone: "error", text: errorMessage(e) });
    }
  };
  return (
    <div className="space-y-5">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Card>
        <h2 className="mb-3 font-heading text-lg font-semibold text-white">Home page</h2>
        <FieldsForm idPrefix="site-home" initial={site.home ?? {}} submitLabel="Save home texts"
          fields={[{ name: "title", label: "Main heading (empty = default)", type: "text", max: 80 }, { name: "text", label: "Text under the heading", type: "textarea", max: 400, rows: 3 }]}
          onSubmit={(v) => save("home", v)} />
      </Card>
      <Card>
        <h2 className="mb-3 font-heading text-lg font-semibold text-white">Footer and YouTube</h2>
        <FieldsForm idPrefix="site-yt" initial={site.youtube ?? {}} submitLabel="Save YouTube link"
          fields={[{ name: "url", label: "YouTube channel link", type: "url", max: 300 }]} onSubmit={(v) => save("youtube", v)} />
        <div className="mt-5">
          <FieldsForm idPrefix="site-foot" initial={site.footer_note ?? {}} submitLabel="Save footer note"
            fields={[{ name: "text", label: "Short footer note", type: "text", max: 200 }]} onSubmit={(v) => save("footer_note", v)} />
        </div>
      </Card>
      <Card>
        <h2 className="mb-1 font-heading text-lg font-semibold text-white">Support us / Donate page</h2>
        <p className="mb-3 text-sm text-muted">
          Shown on techfamilyhub.com/support. Leave a box empty to hide that way of sending. No payment gateway: people
          send the money themselves.
        </p>
        <FieldsForm idPrefix="site-sup" initial={site.support ?? {}} submitLabel="Save support page"
          fields={[
            { name: "why", label: "Why support is needed (short)", type: "textarea", max: 600, rows: 3 },
            { name: "bank", label: "Bank account (bank name, account title, account number / IBAN)", type: "textarea", max: 300, rows: 3 },
            { name: "jazzcash", label: "JazzCash (number and account name)", type: "text", max: 120 },
            { name: "easypaisa", label: "Easypaisa (number and account name)", type: "text", max: 120 },
            { name: "link", label: "Online donation link (optional, https://)", type: "url", max: 300 },
            { name: "note", label: "Note after sending (e.g. send a screenshot on WhatsApp)", type: "text", max: 200 },
          ]}
          onSubmit={(v) => save("support", v)} />
      </Card>
      <Card className={cn(site.maintenance?.on && "border-amber-500/50")}>
        <h2 className="mb-1 font-heading text-lg font-semibold text-white">Maintenance mode</h2>
        <p className="mb-3 text-sm text-muted">When on, visitors and members see a notice. Admins can still log in and use the site.</p>
        <FieldsForm idPrefix="site-mt" initial={site.maintenance ?? {}} submitLabel="Save"
          fields={[{ name: "on", label: "Turn maintenance mode on", type: "checkbox" }, { name: "message", label: "Message for visitors", type: "textarea", max: 300, rows: 2 }]}
          onSubmit={(v) => save("maintenance", v)} />
      </Card>
    </div>
  );
}
