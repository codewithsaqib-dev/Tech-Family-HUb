"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { InvoiceItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { money } from "@/components/sections/freelance/format";

/** #100 printable invoice (Print -> Save as PDF). */
export function InvoiceSheet({ id }: { id: string }) {
  const [i, setI] = useState<InvoiceItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { freelanceApi.invoice(id).then(setI).catch((e) => setError(errorMessage(e))); }, [id]);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!i) return <Spinner />;
  const print = () => { document.body.classList.add("printing-area"); window.print(); document.body.classList.remove("printing-area"); };
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/freelance?tab=invoices" className="text-link inline-flex items-center gap-1 text-sm"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Invoices</Link>
        <Button onClick={print}><Printer aria-hidden="true" className="h-4 w-4" /> Print / Save as PDF</Button>
      </div>
      <article className="print-area mx-auto max-w-3xl rounded-card bg-snow p-8 text-slate-800 sm:p-10">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <p className="text-2xl font-bold text-slate-900">INVOICE</p>
            <p className="mt-1 text-sm">{i.number}</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold text-slate-900">{i.freelancer_name}</p>
            <p>{i.freelancer_email}</p>
          </div>
        </header>
        <section className="mt-6 flex flex-wrap justify-between gap-6 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Bill to</p>
            <p className="mt-1 font-semibold text-slate-900">{i.client_name}</p>
            {i.client_contact && <p className="whitespace-pre-line">{i.client_contact}</p>}
          </div>
          <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-right">
            <dt className="text-slate-500">Date</dt><dd>{formatDate(i.issue_date)}</dd>
            {i.due_date && <><dt className="text-slate-500">Due</dt><dd>{formatDate(i.due_date)}</dd></>}
            <dt className="text-slate-500">Status</dt><dd className="capitalize">{i.status}</dd>
          </dl>
        </section>
        <table className="mt-8 w-full text-sm">
          <thead>
            <tr className="border-b border-slate-300 text-left text-xs uppercase tracking-wide text-slate-500">
              <th scope="col" className="py-2">Description</th><th scope="col" className="py-2 text-right">Qty</th><th scope="col" className="py-2 text-right">Rate</th><th scope="col" className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {i.items.map((l, n) => (
              <tr key={n} className="border-b border-slate-100">
                <td className="py-2">{l.description}</td>
                <td className="py-2 text-right">{l.qty}</td>
                <td className="py-2 text-right">{money(Number(l.rate), i.currency)}</td>
                <td className="py-2 text-right">{money(Number(l.qty) * Number(l.rate), i.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-6 grid max-w-xs grid-cols-2 gap-y-1 text-sm">
          <dt>Subtotal</dt><dd className="text-right">{money(i.subtotal, i.currency)}</dd>
          {i.discount > 0 && <><dt>Discount</dt><dd className="text-right">− {money(i.discount, i.currency)}</dd></>}
          {i.tax_percent > 0 && <><dt>Tax ({i.tax_percent}%)</dt><dd className="text-right">{money(i.tax, i.currency)}</dd></>}
          <dt className="border-t border-slate-300 pt-2 font-bold text-slate-900">Total</dt><dd className="border-t border-slate-300 pt-2 text-right font-bold text-slate-900">{money(i.total, i.currency)}</dd>
        </dl>
        {i.payment_details && <section className="mt-8 text-sm"><p className="text-xs uppercase tracking-wide text-slate-500">Payment details</p><p className="mt-1 whitespace-pre-line">{i.payment_details}</p></section>}
        {i.notes && <section className="mt-5 text-sm"><p className="text-xs uppercase tracking-wide text-slate-500">Notes</p><p className="mt-1 whitespace-pre-line">{i.notes}</p></section>}
        <footer className="mt-10 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">Made with Tech Family Hub · techfamilyhub.com</footer>
      </article>
    </>
  );
}
