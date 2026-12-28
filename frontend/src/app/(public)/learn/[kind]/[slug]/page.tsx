import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { fetchContent } from "@/lib/server-api";
import { fileUrl } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { MiniMarkdown } from "@/components/ui/MiniMarkdown";
import { Badge } from "@/components/ui/Badge";

const PAGE_KINDS = ["blog", "news"];

export async function generateMetadata({ params }: { params: { kind: string; slug: string } }): Promise<Metadata> {
  if (!PAGE_KINDS.includes(params.kind)) return {};
  const c = await fetchContent(params.kind, params.slug);
  return c ? { title: c.title, description: c.summary ?? undefined } : {};
}

export default async function ContentPage({ params }: { params: { kind: string; slug: string } }) {
  if (!PAGE_KINDS.includes(params.kind)) notFound();
  const c = await fetchContent(params.kind, params.slug);
  if (!c) notFound();
  return (
    <article className="container max-w-[760px] py-10 md:py-14">
      <Link href={`/learn?tab=${c.kind}`} className="text-link inline-flex items-center gap-1 text-sm">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> {c.kind === "news" ? "Tech news" : "Blog"}
      </Link>
      <h1 className="hero-title mt-4">{c.title}</h1>
      <p className="mt-3 text-sm text-muted">
        {c.author_name ? `${c.author_name} · ` : ""}{c.published_at ? formatDate(c.published_at) : ""}
      </p>
      {c.tags.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{c.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div>}
      {c.image_id && (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded cover
        <img src={fileUrl(c.image_id)} alt="" className="mt-6 aspect-video w-full rounded-card object-cover" />
      )}
      {c.summary && <p className="mt-6 text-lg text-ink">{c.summary}</p>}
      <div className="mt-6"><MiniMarkdown text={c.body ?? ""} /></div>
    </article>
  );
}
