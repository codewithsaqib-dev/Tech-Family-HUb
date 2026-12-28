"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { careerApi } from "@/lib/endpoints/career";
import { errorMessage } from "@/lib/api";
import type { Recommendation } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

/** #59: recommendations appear on the public profile only after you approve them. */
export function RecommendationsSection() {
  const [items, setItems] = useState<Recommendation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    careerApi.recommendations().then(setItems).catch((e) => setError(errorMessage(e)));
  }, []);

  const set = async (id: string, status: "approved" | "hidden") => {
    try {
      setItems(await careerApi.setRecommendation(id, status));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Card>
      <h2 className="mb-1 font-heading text-base font-semibold text-white">Recommendations</h2>
      <p className="mb-5 text-sm text-muted">
        Teachers, colleagues and clients can write one from your public profile. You decide which ones are shown.
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">No recommendations yet.</p>
      ) : (
        <ul className="space-y-4">
          {items.map((r) => (
            <li key={r.id} className="rounded-tile border border-line p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {r.author_username ? (
                  <Link href={`/u/${r.author_username}`} className="font-medium text-white hover:underline">{r.author_name}</Link>
                ) : (
                  <span className="font-medium text-white">{r.author_name}</span>
                )}
                <span className="text-xs text-muted">{r.relation}</span>
                <Badge tone={r.status === "approved" ? "success" : r.status === "hidden" ? "danger" : "blue"}>{r.status}</Badge>
              </div>
              <p className="whitespace-pre-line text-sm text-ink">{r.body}</p>
              <div className="mt-3 flex gap-2">
                {r.status !== "approved" && <Button size="sm" onClick={() => set(r.id, "approved")}>Show on profile</Button>}
                {r.status !== "hidden" && <Button size="sm" variant="ghost" onClick={() => set(r.id, "hidden")}>Hide</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
