import type { Metadata } from "next";
import { InvoiceSheet } from "@/components/sections/freelance/InvoiceSheet";

export const metadata: Metadata = { title: "Invoice" };

export default function Page({ params }: { params: { id: string } }) {
  return <InvoiceSheet id={params.id} />;
}
