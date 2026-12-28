"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { FIELD_LABEL, ROLE_LABEL } from "@/lib/constants";
import { adminOpsApi, type MonthlyReport } from "@/lib/endpoints/adminOps";
import type { FieldKey, Role } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { JoinsChart, RankedBars } from "@/components/sections/admin/InsightsCharts";

function allDays(month: string, rows: MonthlyReport["daily_signups"]): Array<{ day: string; count: number }> {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const n = new Date(y, m, 0).getDate();
  const map = new Map(rows.map((r) => [r.day, r.count]));
  return Array.from({ length: n }, (_, i) => {
    const day = `${month}-${String(i + 1).padStart(2, "0")}`;
    return { day, count: map.get(day) ?? 0 };
  });
}

function Stat({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <Card>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-heading text-2xl font-bold text-white tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </Card>
  );
}

/** #110 monthly report: a page to read, print or save as PDF. */
export function MonthlyReportView() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [r, setR] = useState<MonthlyReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setR(null); setError(null);
    adminOpsApi.monthly(month).then(setR).catch((e) => setError(errorMessage(e)));
  }, [month]);
  const print = () => { document.body.classList.add("printing-area"); window.print(); document.body.classList.remove("printing-area"); };
  return (
    <>
      <DashboardHeader title="Monthly report" text="Members, jobs, events and growth for one month." action={<Button size="sm" onClick={print} disabled={!r}><Printer aria-hidden="true" className="h-4 w-4" /> Print / PDF</Button>} />
      <div className="mb-6 max-w-xs">
        <FormField id="mr-month" label="Month"><Input id="mr-month" type="month" value={month} max={new Date().toISOString().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></FormField>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {!r && !error ? <Spinner /> : r && (
        <div className="print-area space-y-6">
          <h2 className="font-heading text-xl font-semibold text-white">Tech Family Hub · {r.label}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <li><Stat label="New members" value={r.new_members} note={r.growth_percent === null ? `${r.new_members_prev} last month` : `${r.growth_percent > 0 ? "+" : ""}${r.growth_percent}% vs last month`} /></li>
            <li><Stat label="Total members" value={r.total_members} /></li>
            <li><Stat label="Jobs posted" value={r.jobs_posted} note={`${r.jobs_approved} approved · ${r.jobs_posted_prev} last month`} /></li>
            <li><Stat label="Applications" value={r.applications} /></li>
            <li><Stat label="Events" value={r.events} note={`${r.event_check_ins} check-ins`} /></li>
            <li><Stat label="Community posts" value={r.community_posts} /></li>
            <li><Stat label="Skill tests passed" value={r.tests_passed} /></li>
            <li><Stat label="Freelance work done" value={r.freelance_done} /></li>
          </ul>
          <Card>
            <h3 className="mb-3 font-semibold text-white">Sign-ups per day</h3>
            <JoinsChart days={allDays(r.month, r.daily_signups)} />
          </Card>
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <h3 className="mb-3 font-semibold text-white">New members by type</h3>
              <RankedBars label="New members by type" items={Object.entries(r.new_by_role).map(([k, v]) => ({ label: ROLE_LABEL[k as Role] ?? k, count: v }))} />
            </Card>
            <Card>
              <h3 className="mb-3 font-semibold text-white">Top fields</h3>
              <RankedBars label="Top fields" items={r.top_fields.map((f) => ({ label: FIELD_LABEL[f.field as FieldKey] ?? f.field, count: f.count }))} />
            </Card>
            <Card>
              <h3 className="mb-3 font-semibold text-white">Top cities</h3>
              <RankedBars label="Top cities" items={r.top_cities.map((c) => ({ label: c.city, count: c.count }))} />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
