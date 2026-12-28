import Link from "next/link";
import { ChevronDown, Mail, MapPin, Phone } from "lucide-react";
import { FOOTER_GROUPS, FOOTER_SOCIALS, SITE } from "@/lib/constants";
import { Logo } from "@/components/layout/Logo";
import { getDict } from "@/lib/i18n/server";
import { BRAND_HOVER, SocialIcon } from "@/components/layout/SocialIcon";
import { SupportButtons } from "@/components/sections/shared/SupportButtons";

/** Footer. `youtube` and `note` come from the admin site settings (#106).
 *  Fix List 2: icon-only social links (#10, #11), contact details (#12), link groups with arrows (#13),
 *  "Partner with us" and "Support us" (#14). Display settings moved to the header (#8). */
export function Footer({ youtube, note }: { youtube?: string; note?: string }) {
  const t = getDict();
  const year = new Date().getFullYear();
  const socials = youtube ? [...FOOTER_SOCIALS, { href: youtube, label: "YouTube", icon: "youtube" as const }] : FOOTER_SOCIALS;

  return (
    <footer className="mt-8 border-t border-line">
      <div className="container grid gap-10 py-12 lg:grid-cols-[1.1fr_2.4fr] lg:gap-10">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{t.footer.tagline}</p>

          <ul className="mt-5 space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <Mail aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
              <span>
                <span className="text-muted">{t.footer.email}: </span>
                <a href={`mailto:${SITE.email}`} className="text-ink transition hover:text-white">
                  {SITE.email}
                </a>
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Phone aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
              <span>
                <span className="text-muted">{t.footer.phone}: </span>
                <a href={SITE.whatsappChat} target="_blank" rel="noopener noreferrer" className="text-ink transition hover:text-white" dir="ltr">
                  {SITE.whatsappNumber}
                </a>
                <span className="text-muted"> · </span>
                <a href={SITE.phoneTel} className="text-link text-xs">
                  Call
                </a>
              </span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
              <span>
                <span className="text-muted">{t.footer.address}: </span>
                <span className="text-ink">{t.footer.addressText}</span>
              </span>
            </li>
          </ul>

          <ul aria-label={t.footer.social} className="mt-5 flex flex-wrap gap-1.5">
            {socials.map((s) => (
              <li key={s.label}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={s.label}
                  className="group inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white/[0.02] text-ink transition hover:border-line-strong"
                >
                  <SocialIcon name={s.icon} className={`h-[18px] w-[18px] transition-colors ${BRAND_HOVER[s.icon]}`} />
                  <span className="sr-only">{s.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="Footer">
          {/* Wide screens: the groups simply show open, in columns. */}
          <div className="hidden gap-x-6 lg:grid lg:grid-cols-4">
            {FOOTER_GROUPS.map((g) => (
              <div key={g.key}>
                <p className="flex min-h-9 items-center text-sm font-semibold text-white">{t.footer.groups[g.key] ?? g.label}</p>
                <ul>
                  {g.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="inline-flex min-h-9 items-center text-sm text-ink transition hover:text-white">
                        {t.footer.links[link.href] ?? link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {/* Phones and tablets: each group stays closed until its arrow is tapped. */}
          <div className="grid gap-x-6 sm:grid-cols-2 lg:hidden">
            {FOOTER_GROUPS.map((g) => (
              <details key={g.key} className="group border-b border-line">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
                  {t.footer.groups[g.key] ?? g.label}
                  <ChevronDown aria-hidden="true" className="h-4 w-4 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <ul className="pb-3">
                  {g.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="inline-flex min-h-10 items-center text-sm text-ink transition hover:text-white">
                        {t.footer.links[link.href] ?? link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </nav>
      </div>

      <div className="container pb-6">
        <SupportButtons size="sm" partnerLabel={t.cta.partner} supportLabel={t.cta.support} />
      </div>
      {note && <p className="container pb-3 text-center text-xs text-muted">{note}</p>}
      <p className="pb-8 text-center text-xs text-muted">
        © {year} {SITE.name}
      </p>
    </footer>
  );
}
