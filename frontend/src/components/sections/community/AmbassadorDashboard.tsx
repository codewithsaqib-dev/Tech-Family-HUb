"use client";

import { useEffect, useState } from "react";
import { communityApi } from "@/lib/endpoints/community";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { AmbassadorDash } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { InviteCard } from "@/components/sections/community/InviteCard";

/** #44 ambassador section: invite link, joined count, university members, tasks, ranking. */
export function AmbassadorDashboard() {
  const { user } = useAuth();
  const [d, setD] = useState<AmbassadorDash | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    communityApi.ambassadorDash().then(setD).catch((e) => setError(errorMessage(e)));
  }, []);
  if (!d) return error ? <Alert tone="error">{error}</Alert> : <Spinner />;

  return (
    <>
      <DashboardHeader title="Campus Ambassador" text={d.university ? `${d.university} · ${d.status}` : "Represent Tech Family Hub at your university."} />
      {d.status === "active" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            {[["Joined with your link", d.joined], ["This month", d.joined_this_month], ["Members from your university", d.university_members], ["Your rank this month", d.rank ?? "-"]].map(([l, v]) => (
              <Card key={l as string}><p className="font-heading text-2xl font-bold text-white">{v as number}</p><p className="text-xs text-muted">{l as string}</p></Card>
            ))}
          </div>
          <InviteCard />
          <Card>
            <h2 className="mb-3 font-heading text-base font-semibold text-white">Tasks from the team</h2>
            {d.tasks.length === 0 ? <p className="text-sm text-muted">No tasks yet.</p> : (
              <ul className="space-y-3">
                {d.tasks.map((t) => (
                  <li key={t.id}>
                    <Checkbox id={`task-${t.id}`} label={`${t.title}${t.due_date ? ` (by ${new Date(t.due_date).toLocaleDateString("en-GB")})` : ""}`} checked={t.done}
                      onChange={async (e) => setD(await communityApi.taskDone(t.id, e.target.checked))} />
                    {t.details && <p className="ml-7 text-xs text-muted">{t.details}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : d.status === "pending" ? (
        <Alert tone="info">Your application is with the team. You will get a notification when it is approved.</Alert>
      ) : user?.role === "student" ? (
        <Card>
          <h2 className="mb-1 font-heading text-base font-semibold text-white">Apply to be a Campus Ambassador</h2>
          <p className="mb-4 text-sm text-muted">Tell people at your university about the community, bring in new members and run small sessions. Good work gets certificates.</p>
          <FieldsForm idPrefix="amb" submitLabel="Apply"
            fields={[
              { name: "university", label: "University", type: "text", required: true, max: 150 },
              { name: "motivation", label: "Why you?", type: "textarea", required: true, max: 2000 },
            ]}
            onSubmit={async (v) => setD(await communityApi.applyAmbassador(String(v.university), String(v.motivation)))} />
        </Card>
      ) : (
        <Alert tone="info">Campus ambassadors are students.</Alert>
      )}
    </>
  );
}
