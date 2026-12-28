"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageIntro } from "@/components/sections/shared/PageIntro";

/** #76 "Verify certificate" page. */
export default function VerifyPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <section className="container max-w-xl py-10 md:py-14">
      <PageIntro eyebrow="Certificates" title="Verify a certificate" text="Enter the code printed on a Tech Family Hub certificate." />
      <Card>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) router.push(`/certificates/${encodeURIComponent(code.trim().toUpperCase())}`); }}>
          <Input id="cert-code" aria-label="Certificate code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Certificate code" />
          <Button type="submit">Verify</Button>
        </form>
      </Card>
    </section>
  );
}
