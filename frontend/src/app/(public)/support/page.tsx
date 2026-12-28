import type { Metadata } from "next";
import { Building2, ExternalLink, HeartHandshake, Smartphone, Wallet } from "lucide-react";
import { fetchSiteSettings } from "@/lib/server-api";
import { SITE } from "@/lib/constants";
import { PageIntro } from "@/components/sections/shared/PageIntro";
import { Card } from "@/components/ui/Card";
import { ButtonLink } from "@/components/ui/ButtonLink";

export const metadata: Metadata = {
  title: "Support us",
  description: "Help Tech Family Hub keep running: free jobs, events and learning for Pakistan's tech community.",
};

const DEFAULT_WHY =
  "Tech Family Hub is free for every student, professional and freelancer. Server and domain costs, events, " +
  "certificates and community sessions are paid for by the team. Any support, small or big, keeps it free and growing.";

/** Fix List 2 #14: a simple page saying why support is needed and how to send it. No payment gateway on the site. */
export default async function SupportPage() {
  const s = (await fetchSiteSettings())?.support ?? {};
  const ways = [
    { key: "bank", icon: Building2, title: "Bank transfer", value: s.bank },
    { key: "jazzcash", icon: Smartphone, title: "JazzCash", value: s.jazzcash },
    { key: "easypaisa", icon: Wallet, title: "Easypaisa", value: s.easypaisa },
  ].filter((w) => w.value);
  return (
    <section className="container py-10 md:py-14">
      <PageIntro eyebrow="Support us" title="Help keep Pakistan's Tech Family free" text={s.why || DEFAULT_WHY} />
      {ways.length === 0 && !s.link ? (
        <Card className="max-w-2xl">
          <p className="text-sm text-ink">
            The donation details are being set up. To support us now, message the team on WhatsApp at{" "}
            <a href={SITE.whatsappChat} className="text-link" target="_blank" rel="noopener noreferrer" dir="ltr">
              {SITE.whatsappNumber}
            </a>{" "}
            or email <a href={`mailto:${SITE.email}`} className="text-link">{SITE.email}</a>.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {ways.map(({ key, icon: Icon, title, value }) => (
            <Card key={key}>
              <Icon aria-hidden="true" className="h-6 w-6 text-electric" />
              <h2 className="mt-3 font-heading text-lg font-semibold text-white">{title}</h2>
              <p className="mt-2 whitespace-pre-line text-sm text-ink" dir="auto">{value}</p>
            </Card>
          ))}
          {s.link && (
            <Card>
              <HeartHandshake aria-hidden="true" className="h-6 w-6 text-sunset" />
              <h2 className="mt-3 font-heading text-lg font-semibold text-white">Donate online</h2>
              <a href={s.link} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm mt-3">
                Open donation page <ExternalLink aria-hidden="true" className="h-4 w-4" />
              </a>
            </Card>
          )}
        </div>
      )}
      {s.note && <p className="mt-6 text-sm text-muted">{s.note}</p>}
      <div className="mt-10 rounded-card border border-line p-6">
        <h2 className="font-heading text-lg font-semibold text-white">A university, software house or company?</h2>
        <p className="mt-1 text-sm text-muted">Partner with us for events, internships, sessions and hiring drives.</p>
        <ButtonLink href={SITE.partnerHref} variant="outline" className="mt-4">Partner with us</ButtonLink>
      </div>
    </section>
  );
}
