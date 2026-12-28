import type { Metadata } from "next";
import { CertificateView } from "@/components/sections/events/CertificateView";

export const metadata: Metadata = { title: "Verify certificate", robots: { index: false } };

export default function CertificatePage({ params }: { params: { code: string } }) {
  return (
    <section className="container py-10 md:py-14">
      <CertificateView code={params.code} />
    </section>
  );
}
