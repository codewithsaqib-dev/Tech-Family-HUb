"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { errorMessage } from "@/lib/api";
import type { AvailabilityStatus } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { AVAILABILITY } from "@/components/sections/freelance/format";

interface Range { start: string; end: string; note: string }

/** #99 availability status plus dates you can't take work (shown on your public profile). */
export function AvailabilityEditor() {
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<AvailabilityStatus>("available");
  const [hours, setHours] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<Range[]>([]);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    freelanceApi.availability().then((a) => {
      if (a) {
        setStatus(a.status); setHours(a.hours_per_week ? String(a.hours_per_week) : ""); setNote(a.note ?? "");
        setBusy(a.busy.map((b) => ({ start: b.start, end: b.end, note: b.note ?? "" })));
      }
    }).catch(() => undefined).finally(() => setLoaded(true));
  }, []);
  if (!loaded) return <Spinner />;
  const set = (i: number, patch: Partial<Range>) => setBusy(busy.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      await freelanceApi.setAvailability({
        status, hours_per_week: Number(hours) || null, note: note.trim() || null,
        busy: busy.filter((b) => b.start && b.end).map((b) => ({ start: b.start, end: b.end, note: b.note.trim() || null })),
      });
      setMsg({ tone: "success", text: "Saved. Clients see this on your profile and services." });
    } catch (e) {
      setMsg({ tone: "error", text: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card className="max-w-2xl space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="av-status" label="Status">
          <Select id="av-status" value={status} onChange={(e) => setStatus(e.target.value as AvailabilityStatus)}
            options={(Object.keys(AVAILABILITY) as AvailabilityStatus[]).map((k) => ({ value: k, label: AVAILABILITY[k].label }))} />
        </FormField>
        <FormField id="av-hours" label="Hours per week (optional)">
          <Input id="av-hours" type="number" min={1} max={80} value={hours} onChange={(e) => setHours(e.target.value)} />
        </FormField>
      </div>
      <FormField id="av-note" label="Short note (optional)" hint="e.g. Evenings and weekends only">
        <Input id="av-note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </FormField>
      <div>
        <h2 className="mb-2 font-semibold text-white">Dates you can&apos;t take work</h2>
        <ul className="space-y-3">
          {busy.map((b, i) => (
            <li key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1.4fr_auto]">
              <FormField id={`av-s${i}`} label="From"><Input id={`av-s${i}`} type="date" value={b.start} onChange={(e) => set(i, { start: e.target.value })} /></FormField>
              <FormField id={`av-e${i}`} label="To"><Input id={`av-e${i}`} type="date" value={b.end} min={b.start} onChange={(e) => set(i, { end: e.target.value })} /></FormField>
              <FormField id={`av-n${i}`} label="Reason (optional)"><Input id={`av-n${i}`} maxLength={80} value={b.note} onChange={(e) => set(i, { note: e.target.value })} /></FormField>
              <Button type="button" variant="ghost" size="sm" aria-label="Remove dates" onClick={() => setBusy(busy.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" size="sm" className="mt-3" disabled={busy.length >= 20} onClick={() => setBusy([...busy, { start: "", end: "", note: "" }])}><Plus aria-hidden="true" className="h-4 w-4" /> Add dates</Button>
      </div>
      <Button onClick={save} loading={saving}>Save availability</Button>
    </Card>
  );
}
