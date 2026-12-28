"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { InvoiceItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { Textarea } from "@/components/ui/Textarea";
import { money } from "@/components/sections/freelance/format";

const CURRENCIES = ["PKR", "USD", "EUR", "GBP", "AED", "SAR"];

/** #100 make, keep and print simple invoices. */
export function InvoicesManager() {
  const [items, setItems] = useState<InvoiceItem[] | null>(null);
  const [editing, setEditing] = useState<InvoiceItem | "new" | null>(null);
  const load = () => freelanceApi.invoices().then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, []);
  if (editing) return <InvoiceEditor item={editing === "new" ? null : editing} onDone={() => { setEditing(null); void load(); }} />;
  return (
    <>
      <div className="mb-4 flex justify-end"><Button size="sm" onClick={() => setEditing("new")}><Plus aria-hidden="true" className="h-4 w-4" /> New invoice</Button></div>
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">Make an invoice, then print it or save it as PDF to send to your client.</p> : (
        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-white">{i.number} · {i.client_name}</p>
                  <p className="text-xs text-muted">{formatDate(i.issue_date)} · {money(i.total, i.currency)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={i.status === "paid" ? "success" : i.status === "sent" ? "verified" : "blue"}>{i.status}</Badge>
                  <Link href={`/dashboard/freelance/invoices/${i.id}`} className="btn btn-ghost btn-sm">View / PDF</Link>
                  <Button size="sm" variant="outline" onClick={() => setEditing(i)}>Edit</Button>
                  <Button size="sm" variant="ghost" aria-label={`Delete invoice ${i.number}`} onClick={async () => { if (window.confirm(`Delete invoice ${i.number}?`)) { await freelanceApi.deleteInvoice(i.id); void load(); } }}>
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

interface Line { description: string; qty: string; rate: string }

function InvoiceEditor({ item, onDone }: { item: InvoiceItem | null; onDone: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [v, setV] = useState({
    number: item?.number ?? "", client_name: item?.client_name ?? "", client_contact: item?.client_contact ?? "", currency: item?.currency ?? "PKR",
    discount: String(item?.discount ?? 0), tax_percent: String(item?.tax_percent ?? 0), issue_date: item?.issue_date ?? today, due_date: item?.due_date ?? "",
    notes: item?.notes ?? "", payment_details: item?.payment_details ?? "", status: item?.status ?? "draft",
  });
  const [lines, setLines] = useState<Line[]>(item ? item.items.map((l) => ({ description: l.description, qty: String(l.qty), rate: String(l.rate) })) : [{ description: "", qty: "1", rate: "" }]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<typeof v>) => setV({ ...v, ...patch });
  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const subtotal = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0);
  const base = Math.max(subtotal - (Number(v.discount) || 0), 0);
  const total = base + (base * (Number(v.tax_percent) || 0)) / 100;

  const save = async () => {
    setSaving(true); setError(null);
    const body = {
      ...v, number: v.number.trim() || null, client_contact: v.client_contact.trim() || null, due_date: v.due_date || null,
      notes: v.notes.trim() || null, payment_details: v.payment_details.trim() || null,
      discount: Number(v.discount) || 0, tax_percent: Number(v.tax_percent) || 0,
      items: lines.filter((l) => l.description.trim()).map((l) => ({ description: l.description.trim(), qty: Number(l.qty) || 1, rate: Number(l.rate) || 0 })),
    };
    try {
      if (item) await freelanceApi.updateInvoice(item.id, body);
      else await freelanceApi.createInvoice(body);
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
        <h2 className="font-heading text-lg font-semibold text-white">{item ? `Edit ${item.number}` : "New invoice"}</h2>
        <Button variant="ghost" size="sm" onClick={onDone}>Back</Button>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="iv-client" label="Client name" required><Input id="iv-client" maxLength={150} value={v.client_name} onChange={(e) => set({ client_name: e.target.value })} /></FormField>
        <FormField id="iv-contact" label="Client email / phone / address"><Input id="iv-contact" maxLength={200} value={v.client_contact} onChange={(e) => set({ client_contact: e.target.value })} /></FormField>
        <FormField id="iv-number" label="Invoice number" hint="Leave empty for automatic"><Input id="iv-number" maxLength={30} value={v.number} onChange={(e) => set({ number: e.target.value })} /></FormField>
        <FormField id="iv-cur" label="Currency"><Select id="iv-cur" value={v.currency} onChange={(e) => set({ currency: e.target.value })} options={CURRENCIES.map((c) => ({ value: c, label: c }))} /></FormField>
        <FormField id="iv-issue" label="Invoice date" required><Input id="iv-issue" type="date" value={v.issue_date} onChange={(e) => set({ issue_date: e.target.value })} /></FormField>
        <FormField id="iv-due" label="Due date"><Input id="iv-due" type="date" value={v.due_date} onChange={(e) => set({ due_date: e.target.value })} /></FormField>
      </div>

      <div>
        <h3 className="mb-2 font-semibold text-white">Items</h3>
        <ul className="space-y-3">
          {lines.map((l, i) => (
            <li key={i} className="grid items-end gap-3 sm:grid-cols-[2fr_0.6fr_1fr_auto]">
              <FormField id={`iv-d${i}`} label="Description"><Input id={`iv-d${i}`} maxLength={200} value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} /></FormField>
              <FormField id={`iv-q${i}`} label="Qty"><Input id={`iv-q${i}`} type="number" min={0} step="any" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} /></FormField>
              <FormField id={`iv-r${i}`} label="Rate"><Input id={`iv-r${i}`} type="number" min={0} step="any" value={l.rate} onChange={(e) => setLine(i, { rate: e.target.value })} /></FormField>
              <Button type="button" variant="ghost" size="sm" aria-label={`Remove item ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" size="sm" className="mt-3" disabled={lines.length >= 30} onClick={() => setLines([...lines, { description: "", qty: "1", rate: "" }])}><Plus aria-hidden="true" className="h-4 w-4" /> Add item</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id="iv-disc" label="Discount (amount)"><Input id="iv-disc" type="number" min={0} value={v.discount} onChange={(e) => set({ discount: e.target.value })} /></FormField>
        <FormField id="iv-tax" label="Tax %"><Input id="iv-tax" type="number" min={0} max={50} value={v.tax_percent} onChange={(e) => set({ tax_percent: e.target.value })} /></FormField>
        <FormField id="iv-status" label="Status"><Select id="iv-status" value={v.status} onChange={(e) => set({ status: e.target.value as InvoiceItem["status"] })} options={[{ value: "draft", label: "Draft" }, { value: "sent", label: "Sent" }, { value: "paid", label: "Paid" }]} /></FormField>
      </div>
      <p className="text-right text-sm text-ink">Subtotal {money(subtotal, v.currency)} · <span className="font-semibold text-white">Total {money(Math.round(total * 100) / 100, v.currency)}</span></p>
      <FormField id="iv-pay" label="How to pay you (bank, JazzCash, Easypaisa)" hint="Shown on the invoice. Only share what you are happy for the client to see.">
        <Textarea id="iv-pay" rows={2} maxLength={500} value={v.payment_details} onChange={(e) => set({ payment_details: e.target.value })} />
      </FormField>
      <FormField id="iv-notes" label="Notes"><Textarea id="iv-notes" rows={2} maxLength={1000} value={v.notes} onChange={(e) => set({ notes: e.target.value })} /></FormField>
      <Button onClick={save} loading={saving}>Save invoice</Button>
    </Card>
  );
}
