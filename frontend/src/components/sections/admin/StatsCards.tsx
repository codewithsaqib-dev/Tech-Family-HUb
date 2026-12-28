"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Flag,
  Inbox,
  Users,
  type LucideIcon,
} from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/constants";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { IconTile, type Tone } from "@/components/ui/IconTile";
import type { AdminStats, Role } from "@/types";

const fmt = (n: number) => new Intl.NumberFormat("en-PK").format(n);

export function StatsCards() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.admin
      .stats()
      .then(setStats)
      .catch((err: unknown) => setError(errorMessage(err)));
  }, []);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!stats) {
    return (
      <div
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        aria-busy="true"
      >
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-[118px] rounded-card" />
        ))}
      </div>
    );
  }

  const cards: ReadonlyArray<{
    label: string;
    value: number;
    icon: LucideIcon;
    tone?: Tone;
    href: string;
  }> = [
    {
      label: "Members",
      value: stats.members,
      icon: Users,
      href: "/admin/members",
    },
    {
      label: "Pending opportunities",
      value: stats.pending_opportunities,
      icon: Briefcase,
      href: "/admin/opportunities",
    },
    {
      label: "Live opportunities",
      value: stats.approved_opportunities,
      icon: CheckCircle2,
      href: "/admin/opportunities",
    },
    {
      label: "Pending companies",
      value: stats.pending_companies,
      icon: Building2,
      href: "/admin/companies",
    },
    {
      label: "Open reports",
      value: stats.open_reports,
      icon: Flag,
      href: "/admin/reports",
    },
    {
      label: `New messages (of ${fmt(stats.messages)})`,
      value: stats.unhandled_messages,
      icon: Inbox,
      href: "/admin/messages",
    },
  ];

  const roles = (Object.keys(stats.members_by_role) as Role[]).filter(
    (r) => r !== "admin",
  );

  return (
    <div className="space-y-6">
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <li key={c.label}>
            <Link href={c.href} className="block rounded-card">
              <Card lift className="flex items-center gap-4">
                <IconTile icon={c.icon} tone={c.tone} size="lg" />
                <div>
                  <p className="font-heading text-2xl font-bold text-white">
                    {fmt(c.value)}
                  </p>
                  <p className="text-sm text-muted">{c.label}</p>
                </div>
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      <Card as="section" aria-labelledby="by-role-title">
        <h2
          id="by-role-title"
          className="font-heading text-lg font-semibold text-white"
        >
          Members by role
        </h2>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {roles.map((r) => (
            <div key={r} className="rounded-tile border border-line px-4 py-3">
              <dt className="text-xs text-muted">{ROLE_LABEL[r]}</dt>
              <dd className="mt-1 font-heading text-lg font-semibold text-white">
                {fmt(stats.members_by_role[r])}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
