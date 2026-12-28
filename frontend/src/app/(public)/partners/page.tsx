import type { Metadata } from "next";
import { Handshake } from "lucide-react";
import { fetchContentList } from "@/lib/server-api";
import { fileUrl } from "@/lib/api";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";

export const metadata: Metadata = { title: "Partners", description: "Universities, software houses and companies that work with Tech Family Hub." };

const GROUPS: Array<[string, string]> = [["university", "Universities"], ["company", "Companies and software houses"], ["other", "Other partners"]];

export default async function PartnersPage() {
  const items = await fetchContentList("partner");
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Partners" title="Who we work with" text="Universities, software houses and companies that support Pakistan's tech community." />
      {items.length === 0 ? (
        <EmptyState icon={Handshake} title="Partners coming soon" text="Want to partner with us? Get in touch." />
      ) : GROUPS.map(([key, label]) => {
        const list = items.filter((p) => (p.extra.partner_type ?? "other") === key);
        if (!list.length) return null;
        return (
          <div key={key} className="mb-10">
            <h2 className="mb-4 font-heading text-xl font-semibold text-white">{label}</h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((p) => (
                <li key={p.id} className="glass-card flex items-start gap-4 p-5">
                  {p.image_id && (
                    // eslint-disable-next-line @next/next/no-img-element -- partner logo
                    <img src={fileUrl(p.image_id)} alt="" className="h-14 w-14 shrink-0 rounded bg-snow object-contain p-1" loading="lazy" />
                  )}
                  <div>
                    <h3 className="font-semibold text-white">{p.url ? <a href={p.url} target="_blank" rel="noreferrer" className="hover:underline">{p.title}</a> : p.title}</h3>
                    {p.summary && <p className="mt-1 text-sm text-ink">{p.summary}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <div className="mt-8"><ButtonLink href="/contact">Become a partner</ButtonLink></div>
    </section>
  );
}
