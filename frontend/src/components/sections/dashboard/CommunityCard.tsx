"use client";

import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { SOCIAL_LINKS, WHATSAPP_COMMUNITY_INVITE } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import { BRAND_HOVER, SocialIcon, type SocialIconName } from "@/components/layout/SocialIcon";
import { contentApi } from "@/lib/endpoints/content";

interface CommunityLink {
  href: string;
  label: string;
  hint: string;
  icon: SocialIconName;
}

/* #3: every official link in one place. The WhatsApp Community invite stays dashboard-only (spam).
   YouTube shows once an admin adds the channel link in Content > Site texts.
   Fix List 2 #16: each link uses the platform's own logo (new X mark, WhatsApp, Facebook) with its colour on hover. */
const LINKS: ReadonlyArray<CommunityLink> = [
  { href: WHATSAPP_COMMUNITY_INVITE, label: "WhatsApp Community", hint: "Groups by field", icon: "whatsapp" },
  { href: SOCIAL_LINKS.whatsapp, label: "WhatsApp Channel", hint: "New jobs & news", icon: "whatsapp" },
  { href: SOCIAL_LINKS.facebook, label: "Facebook Page", hint: "Updates", icon: "facebook" },
  { href: SOCIAL_LINKS.facebookGroup, label: "Facebook Group", hint: "Discussions", icon: "facebook" },
  { href: SOCIAL_LINKS.linkedin, label: "LinkedIn", hint: "Company page", icon: "linkedin" },
  { href: SOCIAL_LINKS.x, label: "X", hint: "@techfamilyhub", icon: "x" },
  { href: SOCIAL_LINKS.github, label: "GitHub", hint: "Open projects", icon: "github" },
  { href: SOCIAL_LINKS.instagram, label: "Instagram", hint: "@techfamilyhub", icon: "instagram" },
];

function useLinks(): ReadonlyArray<CommunityLink> {
  const [links, setLinks] = useState<ReadonlyArray<CommunityLink>>(LINKS);
  useEffect(() => {
    contentApi
      .site()
      .then((site) => {
        const url = site.youtube?.url;
        if (url && url.startsWith("https://"))
          setLinks([...LINKS, { href: url, label: "YouTube", hint: "Sessions and tutorials", icon: "youtube" }]);
      })
      .catch(() => undefined);
  }, []);
  return links;
}

/** `compact`: a short card for the top of the dashboard or the right-hand column (Fix List 2 #20). */
export function CommunityCard({ compact = false, className }: { compact?: boolean; className?: string }) {
  const links = useLinks();
  return (
    <Card as="section" aria-labelledby="community-title" className={className}>
      <div className="flex items-start gap-4">
        <IconTile icon={Users} size={compact ? "md" : "lg"} />
        <div>
          <h2 id="community-title" className="font-heading text-lg font-semibold text-white">
            Connect with us
          </h2>
          <p className="mt-1 text-sm text-muted">
            {compact
              ? "Join the WhatsApp Community and follow us for new jobs and events."
              : "Join the WhatsApp Community and introduce yourself with your name, city and tech field. Follow us everywhere else for new jobs and events."}
          </p>
        </div>
      </div>
      <ul className={cn("mt-5 grid gap-2", compact ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-1" : "sm:grid-cols-2 lg:grid-cols-3")}>
        {links.map(({ href, label, hint, icon }) => (
          <li key={label}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex min-h-14 items-center gap-3 rounded-tile border border-line bg-white/[0.03] px-3 py-2 transition hover:border-electric/50 hover:bg-electric/5"
            >
              <SocialIcon name={icon} className={cn("h-5 w-5 shrink-0 text-ink transition-colors", BRAND_HOVER[icon])} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-white">{label}</span>
                {!compact && <span className="block truncate text-xs text-muted">{hint}</span>}
              </span>
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}
