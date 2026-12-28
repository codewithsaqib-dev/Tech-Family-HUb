"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ExternalLink, Github } from "lucide-react";
import { contentApi } from "@/lib/endpoints/content";
import { fileUrl } from "@/lib/api";
import { FIELDS, FIELD_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { useDebounce } from "@/hooks/useDebounce";
import type { FieldKey } from "@/types";
import type { ContentItem, ContentKind } from "@/types/phase3";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { CONTENT } from "@/components/sections/learn/kinds";

export function ContentList({ kind }: { kind: ContentKind }) {
  const [items, setItems] = useState<ContentItem[] | null>(null);
  const [q, setQ] = useState("");
  const [field, setField] = useState("");
  const [level, setLevel] = useState("");
  const dq = useDebounce(q, 300);
  useEffect(() => {
    setItems(null);
    contentApi.list(kind, { q: dq || undefined, field: field || undefined, level: level || undefined }).then(setItems).catch(() => setItems([]));
  }, [kind, dq, field, level]);
  return (
    <div>
      <p className="mb-4 text-sm text-muted">{CONTENT[kind].text}</p>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Input id={`c-q-${kind}`} aria-label="Search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select id={`c-f-${kind}`} aria-label="Field" value={field} onChange={(e) => setField(e.target.value)} options={FIELDS} placeholder="All fields" />
        {kind !== "blog" && kind !== "news" && (
          <Select id={`c-l-${kind}`} aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)} placeholder="All levels"
            options={[{ value: "beginner", label: "Beginner" }, { value: "intermediate", label: "Intermediate" }, { value: "advanced", label: "Advanced" }]} />
        )}
      </div>
      {!items ? <Spinner /> : items.length === 0 ? <EmptyState icon={BookOpen} title="Nothing here yet" text="The team adds new items often." /> : (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <li key={c.id}>
              <Card lift className="flex h-full flex-col">
                {c.image_id && (kind === "blog" || kind === "news") && (
                  // eslint-disable-next-line @next/next/no-img-element -- uploaded cover
                  <img src={fileUrl(c.image_id)} alt="" loading="lazy" className="-mx-1 -mt-1 mb-3 aspect-video w-[calc(100%+0.5rem)] rounded-tile object-cover" />
                )}
                <div className="flex flex-wrap gap-1.5">
                  {c.field && <Badge>{FIELD_LABEL[c.field as FieldKey] ?? c.field}</Badge>}
                  {c.level && <Badge tone="blue">{c.level}</Badge>}
                  {typeof c.extra.format === "string" && <Badge>{c.extra.format}</Badge>}
                  {c.extra.free === true && <Badge tone="success">Free</Badge>}
                  {typeof c.extra.language === "string" && <Badge>{c.extra.language}</Badge>}
                </div>
                <h2 className="mt-2 font-heading font-semibold text-white">
                  {CONTENT[kind].hasPage ? <Link href={`/learn/${kind}/${c.slug}`} className="hover:underline">{c.title}</Link> : c.title}
                </h2>
                {c.summary && <p className="mt-1 text-sm text-ink">{c.summary}</p>}
                {kind === "project_idea" && c.body && <p className="mt-2 line-clamp-4 whitespace-pre-line text-xs text-muted">{c.body}</p>}
                <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs text-muted">
                  <span>{c.published_at ? formatDate(c.published_at) : ""}</span>
                  {c.url && (
                    <a href={c.url} target="_blank" rel="noreferrer nofollow" className="inline-flex items-center gap-1 text-electric hover:underline">
                      {kind === "open_source" ? <Github aria-hidden="true" className="h-3.5 w-3.5" /> : <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />}
                      {kind === "open_source" ? (typeof c.extra.repo === "string" ? c.extra.repo : "Issue") : "Open"}
                    </a>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
