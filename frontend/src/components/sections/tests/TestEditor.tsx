"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { errorMessage } from "@/lib/api";
import type { TestPayload, TestQuestion } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { LEVELS } from "@/components/sections/tests/TestsBrowser";

const MIN = 10;
const MAX = 50;
const blank = (): TestQuestion => ({ q: "", options: ["", "", "", ""], answer: 0, explanation: "" });

/** #43 "Create test" form: 10-50 questions, 4 options each, one correct answer. */
export function TestEditor({ initial, onSave, onCancel }: { initial?: TestPayload; onSave: (t: TestPayload) => Promise<void>; onCancel: () => void }) {
  const [t, setT] = useState<TestPayload>(
    initial ?? { title: "", skill: "", level: "beginner", description: "", time_limit_min: 15, pass_mark: 70, questions: Array.from({ length: MIN }, blank) },
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const setQ = (i: number, patch: Partial<TestQuestion>) =>
    setT((p) => ({ ...p, questions: p.questions.map((q, n) => (n === i ? { ...q, ...patch } : q)) }));

  const check = (): string | null => {
    if (t.title.trim().length < 3 || !t.skill.trim()) return "Add a title and the skill.";
    if (t.questions.length < MIN || t.questions.length > MAX) return `Add between ${MIN} and ${MAX} questions.`;
    for (const [i, q] of t.questions.entries()) {
      if (q.q.trim().length < 5) return `Question ${i + 1} is empty or too short.`;
      if (q.options.some((o) => !o.trim())) return `Question ${i + 1}: fill all 4 options.`;
      if (new Set(q.options.map((o) => o.trim().toLowerCase())).size < 4) return `Question ${i + 1}: the 4 options must be different.`;
    }
    return null;
  };

  const save = async () => {
    const problem = check();
    if (problem) return setError(problem);
    setSaving(true);
    setError(null);
    try {
      await onSave({ ...t, description: t.description || null, questions: t.questions.map((q) => ({ ...q, explanation: q.explanation || null })) });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="grid gap-4 sm:grid-cols-2">
        <FormField id="te-title" label="Test name" required><Input id="te-title" value={t.title} maxLength={120} onChange={(e) => setT({ ...t, title: e.target.value })} /></FormField>
        <FormField id="te-skill" label="Skill" required><Input id="te-skill" value={t.skill} maxLength={60} placeholder="Python" onChange={(e) => setT({ ...t, skill: e.target.value })} /></FormField>
        <FormField id="te-level" label="Level"><Select id="te-level" value={t.level} options={LEVELS} onChange={(e) => setT({ ...t, level: e.target.value })} /></FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField id="te-time" label="Time (minutes)"><Input id="te-time" type="number" min={5} max={120} value={t.time_limit_min} onChange={(e) => setT({ ...t, time_limit_min: Number(e.target.value) })} /></FormField>
          <FormField id="te-pass" label="Pass mark (%)"><Input id="te-pass" type="number" min={40} max={100} value={t.pass_mark} onChange={(e) => setT({ ...t, pass_mark: Number(e.target.value) })} /></FormField>
        </div>
        <FormField id="te-desc" label="Description" className="sm:col-span-2"><Textarea id="te-desc" rows={2} maxLength={1000} value={t.description ?? ""} onChange={(e) => setT({ ...t, description: e.target.value })} /></FormField>
        <p className="text-xs text-muted sm:col-span-2">Tip: about 1 minute per question. {t.questions.length} questions now (min {MIN}, max {MAX}).</p>
      </Card>
      <ol className="space-y-3">
        {t.questions.map((q, i) => (
          <li key={i}>
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-white">Question {i + 1}</p>
                <Button size="sm" variant="ghost" disabled={t.questions.length <= MIN} onClick={() => setT({ ...t, questions: t.questions.filter((_, n) => n !== i) })} aria-label={`Delete question ${i + 1}`}>
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </Button>
              </div>
              <Textarea id={`q-${i}`} aria-label={`Question ${i + 1}`} rows={2} maxLength={1000} value={q.q} onChange={(e) => setQ(i, { q: e.target.value })} />
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((o, oi) => (
                  <label key={oi} className="flex items-center gap-2">
                    <input type="radio" name={`ans-${i}`} checked={q.answer === oi} onChange={() => setQ(i, { answer: oi })} aria-label={`Option ${oi + 1} is correct`} />
                    <Input id={`q-${i}-o-${oi}`} aria-label={`Option ${oi + 1}`} maxLength={300} value={o} placeholder={`Option ${oi + 1}`}
                      onChange={(e) => setQ(i, { options: q.options.map((x, n) => (n === oi ? e.target.value : x)) })} />
                  </label>
                ))}
              </div>
              <Input id={`q-${i}-exp`} aria-label="Explanation (optional)" placeholder="Short explanation of the answer (optional)" maxLength={600} value={q.explanation ?? ""} onChange={(e) => setQ(i, { explanation: e.target.value })} />
            </Card>
          </li>
        ))}
      </ol>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="outline" disabled={t.questions.length >= MAX} onClick={() => setT({ ...t, questions: [...t.questions, blank()] })}>
          <Plus aria-hidden="true" className="h-4 w-4" /> Add question
        </Button>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button onClick={save} loading={saving}>Save test</Button>
        </div>
      </div>
    </div>
  );
}
