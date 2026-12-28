"use client";

import { useEffect, useState } from "react";
import { testsApi } from "@/lib/endpoints/tests";
import { errorMessage } from "@/lib/api";
import type { OwnTest } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { MyTests } from "@/components/sections/tests/MyTests";

/** #43 admins check tests from companies and professionals (wrong answers, copied questions). */
export function AdminTestsReview() {
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [items, setItems] = useState<OwnTest[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [own, setOwn] = useState(false);

  useEffect(() => {
    setItems(null);
    testsApi.adminList(status).then(setItems).catch((e) => setError(errorMessage(e)));
  }, [status]);

  if (own) return <><Button variant="ghost" size="sm" onClick={() => setOwn(false)}>← Back to review</Button><MyTests /></>;

  const act = async (t: OwnTest, action: "approve" | "reject") => {
    let reason: string | undefined;
    if (action === "reject") {
      const r = window.prompt("Why? The creator sees this.");
      if (!r) return;
      reason = r;
    }
    try {
      await testsApi.review(t.id, action, reason);
      setItems((items ?? []).filter((x) => x.id !== t.id));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <>
      <DashboardHeader title="Skill tests" text="Approve tests before they go live." action={<Button size="sm" variant="outline" onClick={() => setOwn(true)}>Website tests</Button>} />
      <div className="mb-4 flex gap-2">
        {(["pending", "approved", "rejected"] as const).map((s) => <Chip key={s} active={status === s} onClick={() => setStatus(s)}>{s}</Chip>)}
      </div>
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">Nothing here.</p> : (
        <ul className="space-y-4">
          {items.map((t) => (
            <li key={t.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-white">{t.title}</p>
                    <p className="text-xs text-muted">{t.skill} · {t.level} · {t.question_count} questions · {t.time_limit_min} min · pass {t.pass_mark}% · by {t.creator_label} ({t.creator_kind})</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? "Hide" : "Check"} questions</Button>
                    {t.status !== "approved" && <Button size="sm" onClick={() => act(t, "approve")}>Approve</Button>}
                    {t.status !== "rejected" && <Button size="sm" variant="danger" onClick={() => act(t, "reject")}>Reject</Button>}
                  </div>
                </div>
                {open === t.id && (
                  <ol className="mt-4 space-y-3 text-sm">
                    {t.questions.map((q, i) => (
                      <li key={i} className="rounded-tile border border-line p-3">
                        <p className="text-white">{i + 1}. {q.q}</p>
                        <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                          {q.options.map((o, oi) => <li key={oi} className={oi === q.answer ? "text-emerald-300" : "text-muted"}>{oi === q.answer ? "✓ " : ""}{o}</li>)}
                        </ul>
                        {q.explanation && <p className="mt-1 text-xs text-muted">{q.explanation}</p>}
                      </li>
                    ))}
                  </ol>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
