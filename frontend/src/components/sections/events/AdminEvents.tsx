"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ScanLine } from "lucide-react";
import { eventsApi } from "@/lib/endpoints/events";
import { errorMessage } from "@/lib/api";
import { downloadText } from "@/lib/format";
import type { FieldDef } from "@/lib/formkit";
import type { EventItem, Registration } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PhotoListField } from "@/components/sections/company3/PhotoListField";
import { EVENT_KIND, eventDate } from "@/components/sections/events/EventCard";
import { FIELDS as FIELDS_LIST } from "@/lib/constants";

const FIELD_OPTIONS = FIELDS_LIST.map((f) => ({ value: f.value, label: f.label }));

const FIELDS: FieldDef[] = [
  { name: "title", label: "Title", type: "text", required: true, max: 150, span: 2 },
  { name: "slug", label: "Link name", type: "text", required: true, max: 80, hint: "e.g. react-workshop-dec" },
  { name: "kind", label: "Type", type: "select", required: true, options: Object.entries(EVENT_KIND).map(([value, label]) => ({ value, label })) },
  { name: "starts_at", label: "Starts", type: "datetime-local", required: true },
  { name: "ends_at", label: "Ends", type: "datetime-local", required: true },
  { name: "location", label: "Place (or 'Online')", type: "text", required: true, max: 200 },
  { name: "city", label: "City (shows the event on the events map)", type: "text", max: 80 },
  { name: "field", label: "Field", type: "select", options: FIELD_OPTIONS, hint: "For the map filter" },
  { name: "organizer", label: "Organizer (only for events by others)", type: "text", max: 120, hint: "Empty = our own event" },
  { name: "external_url", label: "Their event page (events by others)", type: "url", max: 300, span: 2 },
  { name: "online_link", label: "Online link (shown only to registered people)", type: "url", max: 300, span: 2 },
  { name: "capacity", label: "Seats (empty = no limit)", type: "number", min: 1, max: 100000 },
  { name: "status", label: "Status", type: "select", required: true, options: [{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "cancelled", label: "Cancelled" }] },
  { name: "description", label: "Description", type: "textarea", required: true, max: 10000 },
  { name: "cover_id", label: "Cover image", type: "file", kind: "cover", accept: "image/*" },
  { name: "recording_url", label: "Recording (YouTube link, after the event)", type: "url", max: 300, span: 2 },
  { name: "volunteers_needed", label: "We need volunteers", type: "checkbox" },
  { name: "certificates_enabled", label: "Give certificates to people who check in", type: "checkbox" },
];

/** #12 #84 #86 #83 admin: create events, see registrations, check people in, gallery, judges, results. */
export function AdminEvents() {
  const [items, setItems] = useState<EventItem[] | null>(null);
  const [editing, setEditing] = useState<EventItem | "new" | null>(null);
  const [open, setOpen] = useState<EventItem | null>(null);
  const load = () => eventsApi.list("all").then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, []);

  if (editing) {
    return (
      <>
        <DashboardHeader title={editing === "new" ? "New event" : `Edit: ${editing.title}`} action={<Button variant="ghost" onClick={() => setEditing(null)}>Back</Button>} />
        <Card>
          <FieldsForm idPrefix="ev" fields={FIELDS}
            initial={editing === "new" ? { kind: "session", status: "draft", certificates_enabled: true } : (editing as unknown as Record<string, unknown>)}
            submitLabel="Save event"
            onSubmit={async (v) => {
              const body = { ...v, slug: String(v.slug).toLowerCase() };
              if (editing === "new") await eventsApi.create(body);
              else await eventsApi.update(editing.id, body);
              setEditing(null);
              void load();
            }} />
        </Card>
      </>
    );
  }
  if (open) return <EventAdminDetail e={open} onBack={() => { setOpen(null); void load(); }} />;

  return (
    <>
      <DashboardHeader title="Events" text="Sessions, workshops, hackathons and meetups." action={<Button size="sm" onClick={() => setEditing("new")}>New event</Button>} />
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">No events yet.</p> : (
        <ul className="space-y-3">
          {items.map((e) => (
            <li key={e.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-white">{e.title} <Badge>{e.status}</Badge></p>
                  <p className="text-xs text-muted">{EVENT_KIND[e.kind]} · {eventDate(e)} · {e.registered} registered</p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/events/${e.slug}`} className="btn btn-ghost btn-sm">View</Link>
                  <Button size="sm" variant="outline" onClick={() => setEditing(e)}>Edit</Button>
                  <Button size="sm" onClick={() => setOpen(e)}>Check-in & more</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function EventAdminDetail({ e, onBack }: { e: EventItem; onBack: () => void }) {
  const [regs, setRegs] = useState<Registration[] | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [gallery, setGallery] = useState<string[]>(e.gallery_ids);
  const [judges, setJudges] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const loadRegs = () => eventsApi.registrations(e.id).then(setRegs).catch(() => setRegs([]));
  useEffect(() => {
    void loadRegs();
    if (e.kind === "hackathon") eventsApi.judges(e.id).then(setJudges).catch(() => undefined);
  }, [e.id, e.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const checkin = async (c: string) => {
    try {
      const r = await eventsApi.checkin(e.id, c);
      setMsg({ tone: "success", text: r.already ? `${r.name} was already checked in.` : `Checked in: ${r.name} (${r.role})` });
      setCode("");
      void loadRegs();
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err) });
    }
  };

  // Camera scanning where the browser supports BarcodeDetector (Chrome on Android); typing the code always works.
  const scan = async () => {
    const BD = (window as unknown as { BarcodeDetector?: new (o: object) => { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
    if (!BD) return setMsg({ tone: "error", text: "This browser can't scan. Type the code under the QR instead." });
    setScanning(true);
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const v = video.current!;
    v.srcObject = stream;
    await v.play();
    const detector = new BD({ formats: ["qr_code"] });
    const loop = async () => {
      if (!v.srcObject) return;
      const found = await detector.detect(v).catch(() => []);
      if (found[0]) {
        stream.getTracks().forEach((t) => t.stop());
        v.srcObject = null;
        setScanning(false);
        await checkin(found[0].rawValue);
      } else window.setTimeout(loop, 300);
    };
    void loop();
  };

  const csv = () => {
    const rows = [["Name", "Email", "Role", "Status", "Checked in", "Note"], ...(regs ?? []).map((r) => [r.person.full_name, r.email, r.role, r.status, r.checked_in_at ?? "", r.note ?? ""])];
    downloadText(`${e.slug}-registrations.csv`, rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"));
  };

  return (
    <>
      <DashboardHeader title={e.title} text={eventDate(e)} action={<Button variant="ghost" onClick={onBack}>Back</Button>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold text-white">Registrations ({regs?.length ?? 0})</h2>
            <Button size="sm" variant="outline" onClick={csv}>Download CSV</Button>
          </div>
          {!regs ? <Spinner /> : (
            <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Name</th><th>Role</th><th>Code</th><th>Checked in</th></tr></thead>
              <tbody>{regs.map((r) => (
                <tr key={r.id}><td>{r.person.full_name}<br /><span className="text-xs text-muted">{r.email}</span></td><td>{r.role}{r.status === "cancelled" ? " (cancelled)" : ""}</td>
                  <td className="font-mono text-xs">{r.checkin_code}</td><td>{r.checked_in_at ? new Date(r.checked_in_at).toLocaleTimeString("en-GB") : (
                    r.status === "registered" && <Button size="sm" variant="ghost" onClick={() => checkin(r.checkin_code)}>Check in</Button>)}</td></tr>
              ))}</tbody></table></div>
          )}
        </Card>
        <div className="space-y-6">
          <Card className="space-y-3">
            <h2 className="font-heading text-base font-semibold text-white">Check-in at the door</h2>
            {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
            <form className="flex gap-2" onSubmit={(x) => { x.preventDefault(); void checkin(code); }}>
              <Input id="ci-code" aria-label="Check-in code" placeholder="Code under the QR" value={code} onChange={(x) => setCode(x.target.value)} />
              <Button type="submit">Check in</Button>
            </form>
            <Button variant="outline" fullWidth onClick={() => void scan()} disabled={scanning}><ScanLine aria-hidden="true" className="h-4 w-4" /> Scan QR with camera</Button>
            <video ref={video} className={scanning ? "w-full rounded-tile" : "hidden"} muted playsInline />
          </Card>
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Photo gallery</h2>
            <PhotoListField id="ev-gallery" kind="event_photo" max={60} value={gallery} onChange={async (ids) => { setGallery(ids); await eventsApi.gallery(e.id, ids); }} />
          </Card>
          {e.kind === "hackathon" && (
            <Card className="space-y-3">
              <h2 className="font-heading text-base font-semibold text-white">Judges</h2>
              <ul className="text-sm text-ink">{judges.map((j) => <li key={j}>{j}</li>)}</ul>
              <FieldsForm idPrefix="judge" resetOnSuccess submitLabel="Add judge" fields={[{ name: "email", label: "Judge's account email", type: "email", required: true }]}
                onSubmit={async (v) => setJudges(await eventsApi.addJudge(e.id, String(v.email)))} />
              <Button variant={e.results_published ? "ghost" : "primary"} onClick={async () => { await eventsApi.results(e.id, !e.results_published); onBack(); }}>
                {e.results_published ? "Hide results" : "Publish results"}
              </Button>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
