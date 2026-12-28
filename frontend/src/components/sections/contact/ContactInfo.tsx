import { Mail, MapPin, MessageCircle, type LucideIcon } from "lucide-react";
import { SITE, SOCIAL_LINKS } from "@/lib/constants";
import { Card } from "@/components/ui/Card";
import { IconTile, type Tone } from "@/components/ui/IconTile";

const ITEMS: ReadonlyArray<{
  icon: LucideIcon;
  tone?: Tone;
  title: string;
  value: string;
  href?: string;
}> = [
  {
    icon: MessageCircle,
    title: "WhatsApp",
    value: SITE.whatsappNumber,
    href: SITE.whatsappChat,
  },
  {
    icon: Mail,
    title: "Email",
    value: SITE.email,
    href: `mailto:${SITE.email}`,
  },
  { icon: MapPin, title: "Address", value: SITE.address },
];

const FOLLOW = [
  { label: "Facebook", href: SOCIAL_LINKS.facebook },
  { label: "LinkedIn", href: SOCIAL_LINKS.linkedin },
  { label: "Instagram", href: SOCIAL_LINKS.instagram },
  { label: "X", href: SOCIAL_LINKS.x },
  { label: "GitHub", href: SOCIAL_LINKS.github },
];

export function ContactInfo() {
  return (
    <div className="flex flex-col gap-4">
      {ITEMS.map((item) => (
        <Card
          key={item.title}
          lift
          className="flex items-center gap-4 p-4 sm:p-5"
        >
          <IconTile icon={item.icon} tone={item.tone} size="lg" />
          <div className="min-w-0">
            <h3 className="font-heading text-sm font-semibold text-white">
              {item.title}
            </h3>
            {item.href ? (
              <a
                href={item.href}
                {...(item.href.startsWith("http")
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="mt-0.5 block break-words text-sm text-ink transition hover:text-white"
              >
                {item.value}
              </a>
            ) : (
              <p className="mt-0.5 break-words text-sm text-ink">
                {item.value}
              </p>
            )}
          </div>
        </Card>
      ))}

      <Card className="p-4 sm:p-5">
        <h3 className="font-heading text-sm font-semibold text-white">
          Follow us
        </h3>
        <ul className="mt-3 flex flex-wrap gap-2">
          {FOLLOW.map((f) => (
            <li key={f.label}>
              <a
                href={f.href}
                target="_blank"
                rel="noopener noreferrer"
                className="chip text-xs"
              >
                {f.label}
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
