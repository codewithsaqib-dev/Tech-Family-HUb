"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Clock, XCircle } from "lucide-react";
import { testsApi } from "@/lib/endpoints/tests";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useAuth } from "@/hooks/useAuth";
import type { Attempt, TestDetail, TestResult } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

/** #43 test page: info, start, timed questions, result. */
export function TestRunner({ id }: { id: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [d, setD] = useState<TestDetail | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Array<number | null>>([]);
  const [left, setLeft] = useState(0);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submitted = useRef(false);

  useEffect(() => {
    testsApi.get(id).then(setD).catch((e) => setError(errorMessage(e)));
  }, [id, user?.id]);

  const submit = useCallback(async () => {
    if (!attempt || submitted.current) return;
    submitted.current = true;
    setBusy(true);
    try {
      setResult(await testsApi.submit(attempt.id, answers));
      setAttempt(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [attempt, answers]);

  useEffect(() => {
    if (!attempt) return;
    const tick = () => {
      const s = Math.max(0, Math.round((new Date(attempt.deadline_at).getTime() - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) void submit();
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [attempt, submit]);

  const start = async () => {
    if (!user) return router.push(`/login?next=/tests/${id}`);
    setBusy(true);
    setError(null);
    try {
      const a = await testsApi.start(id);
      submitted.current = false;
      setAttempt(a);
      setAnswers(a.questions.map(() => null));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (error && !d) return <Alert tone="error">{error}</Alert>;
  if (!d) return <Spinner />;

  if (result) {
    return (
      <Card className="text-center">
        {result.passed ? <BadgeCheck aria-hidden="true" className="mx-auto h-12 w-12 text-emerald-400" /> : <XCircle aria-hidden="true" className="mx-auto h-12 w-12 text-red-400" />}
        <h1 className="mt-3 font-heading text-2xl font-bold text-white">{result.passed ? "You passed!" : "Not this time"}</h1>
        <p className="mt-2 text-ink">Score {result.score}% ({result.correct} of {result.total} correct). Pass mark {result.pass_mark}%.</p>
        {result.late && <p className="mt-2 text-sm text-sunset">Time ran out before you submitted.</p>}
        {result.passed ? (
          <p className="mt-3 text-sm text-muted">The <strong className="text-white">{result.skill} Verified</strong> badge is now on your profile and resume.</p>
        ) : (
          <p className="mt-3 text-sm text-muted">You can try again in 7 days.</p>
        )}
        <div className="mt-5 flex justify-center gap-2">
          <Link href="/tests" className="btn btn-outline btn-sm">More tests</Link>
          <Link href="/dashboard/tests" className="btn btn-primary btn-sm">My results</Link>
        </div>
      </Card>
    );
  }

  if (attempt) {
    const done = answers.filter((a) => a !== null).length;
    const mm = String(Math.floor(left / 60)).padStart(2, "0");
    const ss = String(left % 60).padStart(2, "0");
    return (
      <div>
        <div className="sticky top-16 z-10 mb-4 flex items-center justify-between rounded-card border border-line bg-card/95 p-3 backdrop-blur">
          <p className="text-sm text-white">{attempt.title} · {done}/{attempt.questions.length} answered</p>
          <p className={cn("inline-flex items-center gap-1 font-mono text-sm", left < 60 ? "text-red-300" : "text-white")} aria-live="off">
            <Clock aria-hidden="true" className="h-4 w-4" /> {mm}:{ss}
          </p>
        </div>
        <ol className="space-y-4">
          {attempt.questions.map((q) => (
            <li key={q.index}>
              <Card>
                <fieldset>
                  <legend className="mb-3 font-medium text-white">{q.index + 1}. <span className="whitespace-pre-line">{q.q}</span></legend>
                  <div className="space-y-2">
                    {q.options.map((o, oi) => (
                      <label key={oi} className={cn("flex cursor-pointer items-start gap-3 rounded-tile border p-3 text-sm", answers[q.index] === oi ? "border-electric bg-electric/10 text-white" : "border-line text-ink hover:border-white/30")}>
                        <input type="radio" name={`q-${q.index}`} className="mt-0.5" checked={answers[q.index] === oi}
                          onChange={() => setAnswers((prev) => prev.map((v, i) => (i === q.index ? oi : v)))} />
                        <span className="whitespace-pre-line">{o}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </Card>
            </li>
          ))}
        </ol>
        {error && <Alert tone="error" className="mt-4">{error}</Alert>}
        <div className="mt-6 flex justify-end">
          <Button size="lg" loading={busy} onClick={() => {
            if (done < attempt.questions.length && !window.confirm(`${attempt.questions.length - done} questions are not answered. Submit anyway?`)) return;
            void submit();
          }}>Submit test</Button>
        </div>
      </div>
    );
  }

  return (
    <Card>
      <div className="flex flex-wrap gap-1.5"><Badge tone="blue">{d.skill}</Badge><Badge>{d.level}</Badge></div>
      <h1 className="mt-3 font-heading text-2xl font-bold text-white">{d.title}</h1>
      <p className="mt-1 text-sm text-muted">Created by {d.creator_label}</p>
      {d.description && <p className="mt-4 whitespace-pre-line text-sm text-ink">{d.description}</p>}
      <ul className="mt-4 space-y-1 text-sm text-ink">
        <li>{d.question_count} multiple-choice questions, shuffled each time</li>
        <li>{d.time_limit_min} minutes. It submits itself when time is up.</li>
        <li>Pass mark {d.pass_mark}%. If you fail, you can retake it after 7 days.</li>
        <li>Pass to get the &quot;{d.skill} Verified&quot; badge on your profile.</li>
      </ul>
      {d.passed && <Alert tone="success" className="mt-4">You passed this test (best {d.my_best}%).</Alert>}
      {d.retake_after && <Alert tone="info" className="mt-4">You can retake this test after {new Date(d.retake_after).toLocaleDateString("en-GB")}.</Alert>}
      {error && <Alert tone="error" className="mt-4">{error}</Alert>}
      {!d.passed && !d.retake_after && (
        <Button className="mt-5" size="lg" loading={busy} onClick={start}>{d.open_attempt_id ? "Continue test" : "Start test"}</Button>
      )}
    </Card>
  );
}
