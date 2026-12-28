"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Clock } from "lucide-react";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { errorMessage, fileUrl } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { FreelanceReviewItem, GigItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { Avatar } from "@/components/sections/career/Avatar";
import { AVAILABILITY, money } from "@/components/sections/freelance/format";
import { ReviewsList } from "@/components/sections/freelance/ReviewsList";
import { Stars } from "@/components/sections/freelance/Stars";

/** #97 service page with a request button. */
export function GigView({ id }: { id: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [g, setG] = useState<GigItem | null>(null);
  const [reviews, setReviews] = useState<FreelanceReviewItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    freelanceApi.gig(id).then((x) => { setG(x); return freelanceApi.reviews(x.freelancer.id).then(setReviews); }).catch((e) => setError(errorMessage(e)));
  }, [id, user?.id]);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!g) return <Spinner />;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Card>
          <h1 className="font-heading text-2xl font-bold text-white">{g.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3"><Stars rating={g.rating} count={g.reviews} /><span className="text-xs text-muted">{g.orders_done} done</span></div>
          {g.image_ids.length > 0 && (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {g.image_ids.map((img) => (
                <li key={img}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- sample work */}
                  <img src={fileUrl(img)} alt="Sample work" loading="lazy" className="aspect-video w-full rounded-tile object-cover" />
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-ink">{g.description}</div>
          {g.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{g.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div>}
        </Card>
        <section aria-labelledby="rv-h">
          <h2 id="rv-h" className="mb-3 font-heading text-lg font-semibold text-white">Reviews for {g.freelancer.full_name}</h2>
          <ReviewsList items={reviews} />
        </section>
      </div>
      <aside className="space-y-4">
        <Card>
          <p className="font-heading text-2xl font-bold text-white">{money(g.price)}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted"><Clock aria-hidden="true" className="h-4 w-4" />Delivery in {g.delivery_days} day{g.delivery_days === 1 ? "" : "s"}</p>
          {g.includes.length > 0 && (
            <ul className="mt-4 space-y-1.5">{g.includes.map((x) => <li key={x} className="flex gap-2 text-sm text-ink"><Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />{x}</li>)}</ul>
          )}
          <div className="mt-5">
            {g.is_owner ? <ButtonLink href="/dashboard/freelance?tab=gigs" size="sm" variant="outline">Edit in dashboard</ButtonLink>
              : !user ? <ButtonLink href={`/login?next=/freelance/gigs/${g.id}`} size="sm">Log in to request</ButtonLink>
              : sent ? <Alert tone="success">Request sent. {g.freelancer.full_name} will reply soon.</Alert>
              : <Button className="w-full" onClick={() => setOpen(true)}>Request this service</Button>}
          </div>
          <p className="mt-3 text-xs text-muted">Agree on details first. Payment is made directly to the freelancer.</p>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <Avatar id={g.freelancer.avatar_id} name={g.freelancer.full_name} />
            <div>
              <p className="text-white">{g.freelancer.username ? <Link href={`/u/${g.freelancer.username}`} className="hover:underline">{g.freelancer.full_name}</Link> : g.freelancer.full_name}</p>
              {g.availability && <p className="inline-flex items-center gap-1.5 text-xs text-muted"><span className={`h-2 w-2 rounded-full ${AVAILABILITY[g.availability].dot}`} />{AVAILABILITY[g.availability].label}</p>}
            </div>
          </div>
        </Card>
      </aside>
      <Modal open={open} title={`Request: ${g.title}`} onClose={() => setOpen(false)}>
        <FieldsForm idPrefix="ord" submitLabel="Send request" onCancel={() => setOpen(false)}
          fields={[{ name: "message", label: "Tell them what you need", type: "textarea", required: true, min: 10, max: 3000, rows: 6 }]}
          onSubmit={async (v) => { await freelanceApi.order(g.id, String(v.message)); setOpen(false); setSent(true); router.refresh(); }} />
      </Modal>
    </div>
  );
}
