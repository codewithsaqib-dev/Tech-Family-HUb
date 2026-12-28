import Link from "next/link";
import { fileUrl } from "@/lib/api";
import { fetchContentList } from "@/lib/server-api";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** #39 "Our partners" strip on the home page (hidden until partners are added). */
export async function PartnersStrip() {
  const partners = await fetchContentList("partner");
  if (!partners.length) return null;
  return (
    <section className="section">
      <div className="container">
        <SectionHeading title="Our partners" aside={<Link href="/partners" className="text-link text-sm">All partners</Link>} />
        <ul className="flex flex-wrap items-center gap-6">
          {partners.slice(0, 12).map((p) => (
            <li key={p.id}>
              {p.image_id ? (
                // eslint-disable-next-line @next/next/no-img-element -- partner logo
                <img src={fileUrl(p.image_id)} alt={p.title} className="h-12 w-auto rounded bg-snow p-1.5" loading="lazy" />
              ) : <span className="text-sm text-ink">{p.title}</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
