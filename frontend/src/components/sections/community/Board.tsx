"use client";

import { useEffect, useState } from "react";
import { MessagesSquare } from "lucide-react";
import { communityApi } from "@/lib/endpoints/community";
import { errorMessage } from "@/lib/api";
import { FIELDS } from "@/lib/constants";
import { useDebounce } from "@/hooks/useDebounce";
import type { PostItem, PostKind } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { BOARD } from "@/components/sections/community/kinds";
import { NewPostButton } from "@/components/sections/community/NewPostButton";
import { PostCard } from "@/components/sections/community/PostCard";

const PAGE = 18;

/** One board of the posts engine. */
export function Board({ kind, groupId, companyId }: { kind: PostKind; groupId?: string; companyId?: string }) {
  const [items, setItems] = useState<PostItem[] | null>(null);
  const [q, setQ] = useState("");
  const [field, setField] = useState("");
  const [sort, setSort] = useState<"new" | "top" | "unanswered">("new");
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const dq = useDebounce(q, 300);

  useEffect(() => {
    setItems(null);
    communityApi.posts({ kind, q: dq || undefined, field: field || undefined, sort, group: groupId, company: companyId, limit: PAGE })
      .then((r) => { setItems(r); setMore(r.length === PAGE); })
      .catch((e) => { setError(errorMessage(e)); setItems([]); });
  }, [kind, dq, field, sort, groupId, companyId, reload]);

  const loadMore = async () => {
    const r = await communityApi.posts({ kind, q: dq || undefined, field: field || undefined, sort, group: groupId, company: companyId, offset: items?.length ?? 0, limit: PAGE });
    setItems([...(items ?? []), ...r]);
    setMore(r.length === PAGE);
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">{BOARD[kind].text}</p>
        <NewPostButton kind={kind} groupId={groupId} companyId={companyId} onCreated={() => setReload((n) => n + 1)} />
      </div>
      {kind !== "feedback" && (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <Input id={`b-q-${kind}`} aria-label="Search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select id={`b-f-${kind}`} aria-label="Field" value={field} onChange={(e) => setField(e.target.value)} options={FIELDS} placeholder="All fields" />
          <Select id={`b-s-${kind}`} aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}
            options={[{ value: "new", label: "Newest" }, { value: "top", label: "Most upvoted" }, ...(kind === "question" ? [{ value: "unanswered", label: "Fewest answers" }] : [])]} />
        </div>
      )}
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {!items ? <Spinner /> : items.length === 0 ? (
        <EmptyState icon={MessagesSquare} title="Nothing here yet" text="Be the first to post." />
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((p) => <li key={p.id}><PostCard p={p} /></li>)}
          </ul>
          {more && <div className="mt-6 flex justify-center"><Button variant="outline" onClick={loadMore}>Show more</Button></div>}
        </>
      )}
    </div>
  );
}
