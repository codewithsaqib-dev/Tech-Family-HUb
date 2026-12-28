"use client";

import { useEffect, useState } from "react";
import { communityApi } from "@/lib/endpoints/community";
import { FIELDS } from "@/lib/constants";
import { useAuth } from "@/hooks/useAuth";
import type { MentorItem, MentorshipItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { DashboardHeader } from "@/components/layout/DashboardHeader";

export function MentorshipDashboard() {
  const { user } = useAuth();
  const [me, setMe] = useState<MentorItem | null>(null);
  const [sessions, setSessions] = useState<MentorshipItem[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    communityApi.myMentor().then(setMe).catch(() => undefined);
    communityApi.sessions().then(setSessions).catch(() => undefined);
  }, []);
  const canMentor = user?.role === "professional" || user?.role === "freelancer";

  return (
    <>
      <DashboardHeader title="Mentorship" text="Sessions you asked for, and, for mentors, requests from students." />
      <Card className="mb-6">
        <h2 className="mb-3 font-heading text-base font-semibold text-white">Sessions</h2>
        {sessions.length === 0 ? <p className="text-sm text-muted">No sessions yet. Find a mentor on the Mentors page.</p> : (
          <ul className="divide-y divide-line">
            {sessions.map((s) => {
              const asMentor = s.mentor.id === user?.id;
              return (
                <li key={s.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-white">{s.topic} <span className="text-xs text-muted">· {asMentor ? `from ${s.student.full_name}` : `with ${s.mentor.full_name}`}</span></p>
                    <Badge tone={s.status === "accepted" ? "success" : s.status === "declined" ? "danger" : "blue"}>{s.status}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-ink">{s.message}</p>
                  {s.proposed_time && <p className="text-xs text-muted">Suggested: {new Date(s.proposed_time).toLocaleString("en-GB")}</p>}
                  {s.response && <p className="mt-1 text-xs text-muted">Mentor: {s.response}</p>}
                  {asMentor && s.status === "pending" && (
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" onClick={async () => setSessions(await communityApi.decideSession(s.id, "accepted", window.prompt("Message (time, link)...") ?? null))}>Accept</Button>
                      <Button size="sm" variant="ghost" onClick={async () => setSessions(await communityApi.decideSession(s.id, "declined", window.prompt("Reason (optional)") ?? null))}>Decline</Button>
                    </div>
                  )}
                  {asMentor && s.status === "accepted" && <Button size="sm" variant="ghost" className="mt-2" onClick={async () => setSessions(await communityApi.decideSession(s.id, "done", null))}>Mark done</Button>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {canMentor && (
        <Card>
          <h2 className="mb-1 font-heading text-base font-semibold text-white">{me ? `Mentor profile (${me.status})` : "Become a mentor"}</h2>
          <p className="mb-4 text-sm text-muted">Admins approve mentors so only trusted people mentor students.</p>
          {msg && <Alert tone="success" className="mb-3">{msg}</Alert>}
          <FieldsForm idPrefix="mentor"
            initial={me ? { fields: me.fields.map((f) => FIELDS.find((x) => x.value === f)?.label ?? f), experience: me.experience, availability: me.availability } : {}}
            fields={[
              { name: "fields", label: "Fields you mentor in", type: "tags", required: true, maxItems: 5, hint: FIELDS.map((f) => f.label).join(", ") },
              { name: "experience", label: "Your experience", type: "textarea", required: true, max: 2000 },
              { name: "availability", label: "Free time", type: "text", required: true, max: 300, placeholder: "Sunday evenings, 1 hour" },
            ]}
            submitLabel={me ? "Update" : "Apply"}
            onSubmit={async (v) => {
              const fields = (v.fields as string[]).map((t) => FIELDS.find((f) => f.label.toLowerCase() === t.toLowerCase() || f.value === t)?.value).filter(Boolean);
              setMe(await communityApi.becomeMentor({ ...v, fields }));
              setMsg(me ? "Updated." : "Applied. An admin will review it.");
            }} />
        </Card>
      )}
    </>
  );
}
