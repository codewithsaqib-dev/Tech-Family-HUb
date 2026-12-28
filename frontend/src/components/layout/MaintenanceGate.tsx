"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Wrench } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

/** #106 maintenance mode: visitors see a notice, admins keep using the site. */
export function MaintenanceGate({ on, message, children }: { on: boolean; message?: string; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (!on || user?.role === "admin") return <>{children}</>;
  if (loading) return null;
  return (
    <main id="main" className="container flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
      <Wrench aria-hidden="true" className="h-10 w-10 text-electric" />
      <h1 className="hero-title mt-4">We&apos;ll be back soon</h1>
      <p className="mt-4 max-w-md text-ink">{message || "The site is under maintenance for a short time. Please check again in a little while."}</p>
      <Link href="/login" className="text-link mt-6 text-sm">Team login</Link>
    </main>
  );
}
