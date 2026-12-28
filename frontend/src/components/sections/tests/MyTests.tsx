"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Plus } from "lucide-react";
import { testsApi } from "@/lib/endpoints/tests";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { OwnTest, TestResult } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { TestEditor } from "@/components/sections/tests/TestEditor";

/** Dashboard "Skill tests": my results and badges; for companies, verified professionals and admins, tests I made. */
export function MyTests() {
  const { user } = useAuth();
  const [results, setResults] = useState<TestResult[]>([]);
  const [mine, setMine] = useState<OwnTest[]>([]);
  const [editing, setEditing] = useState<OwnTest | "new" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const canCreate = user && (user.role === "company" || user.role === "admin" || (user.role === "professional" && user.profile?.verified_at));

  useEffect(() => {
    if (!user) return;
    if (user.role !== "admin" && user.role !== "company") testsApi.results().then(setResults).catch(() => undefined);
    if (canCreate) testsApi.mine().then(setMine).catch((e) => setMsg(errorMessage(e)));
  }, [user, canCreate]);

  if (editing) {
    return (
      <>
        <DashboardHeader title={editing === "new" ? "Create a test" : `Edit: ${editing.title}`} text={user?.role === "admin" ? "Website tests go live straight away." : "An admin checks every test before it goes live."} />
        <TestEditor
          initial={editing === "new" ? undefined : { ...editing, description: editing.description }}
          onCancel={() => setEditing(null)}
          onSave={async (t) => {
            if (editing === "new") await testsApi.create(t);
            else await testsApi.update(editing.id, t);
            setMine(await testsApi.mine());
            setEditing(null);
            setMsg(user?.role === "admin" ? "Saved and live." : "Saved. It is waiting for admin approval.");
          }}
        />
      </>
    );
  }

  return (
    <>
      <DashboardHeader title="Skill tests" text="Pass a test to get a verified skill badge on your profile."
        action={<Link href="/tests" className="btn btn-outline btn-sm">Browse tests</Link>} />
      {msg && <Alert tone="success" className="mb-4">{msg}</Alert>}
      {user?.role !== "admin" && user?.role !== "company" && (
        <Card className="mb-6">
          <h2 className="mb-3 font-heading text-base font-semibold text-white">My results</h2>
          {results.length === 0 ? <p className="text-sm text-muted">No tests taken yet.</p> : (
            <ul className="divide-y divide-line">
              {results.map((r) => (
                <li key={r.attempt_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <Link href={`/tests/${r.test_id}`} className="text-white hover:underline">{r.title}</Link>
                  <span className="flex items-center gap-2">
                    {r.passed && <BadgeCheck aria-label="Passed" className="h-4 w-4 text-emerald-400" />}
                    <Badge tone={r.passed ? "success" : "danger"}>{r.score}%</Badge>
                    <span className="text-xs text-muted">{new Date(r.submitted_at).toLocaleDateString("en-GB")}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {canCreate ? (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold text-white">Tests I made</h2>
            <Button size="sm" onClick={() => setEditing("new")}><Plus aria-hidden="true" className="h-4 w-4" /> Create test</Button>
          </div>
          {mine.length === 0 ? <p className="text-sm text-muted">None yet. Companies can attach their tests to job posts.</p> : (
            <ul className="divide-y divide-line">
              {mine.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-white">{t.title} <span className="text-xs text-muted">· {t.skill} · {t.question_count} questions</span></p>
                    <p className="text-xs text-muted">{t.attempts} attempts{t.pass_rate !== null ? ` · ${t.pass_rate}% passed` : ""}</p>
                    {t.reject_reason && <p className="text-xs text-red-300">Not approved: {t.reject_reason}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={t.status === "approved" ? "success" : t.status === "rejected" ? "danger" : "blue"}>{t.status}</Badge>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(t)}>Edit</Button>
                    <Button size="sm" variant="ghost" onClick={async () => {
                      if (!window.confirm("Delete this test?")) return;
                      await testsApi.remove(t.id);
                      setMine(mine.filter((x) => x.id !== t.id));
                    }}>Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : user?.role === "professional" ? (
        <p className="text-sm text-muted">Verified professionals can create tests. Ask an admin to verify your profile.</p>
      ) : null}
    </>
  );
}
