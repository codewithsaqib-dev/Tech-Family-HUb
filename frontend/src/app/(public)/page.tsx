import { SOCIAL_LINKS } from "@/lib/constants";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { PageHero } from "@/components/sections/shared/PageHero";
import { StatsRow } from "@/components/sections/shared/StatsRow";
import { CtaStrip } from "@/components/sections/shared/CtaStrip";
import { FieldsGrid } from "@/components/sections/home/FieldsGrid";
import { Benefits } from "@/components/sections/home/Benefits";
import { Audience } from "@/components/sections/home/Audience";
import { HowToJoin } from "@/components/sections/home/HowToJoin";
import { FinalCta } from "@/components/sections/home/FinalCta";
import { Spotlight } from "@/components/sections/home/Spotlight";
import { PartnersStrip } from "@/components/sections/learn/PartnersStrip";
import { fetchSiteSettings } from "@/lib/server-api";
import { getDict, getLang } from "@/lib/i18n/server";

export default async function HomePage() {
  // Admin-edited home texts (#106) are in English; Urdu visitors see the Urdu texts (#20).
  const lang = getLang();
  const t = getDict();
  const home = lang === "en" ? (await fetchSiteSettings())?.home : undefined;
  return (
    <>
      <PageHero
        eyebrow={t.home.eyebrow}
        title={home?.title || t.home.title}
        text={home?.text || t.home.text}
        actions={
          <>
            <ButtonLink href="/join">{t.home.join}</ButtonLink>
            <ButtonLink href={SOCIAL_LINKS.whatsapp} external variant="outline">
              {t.home.whatsapp}
            </ButtonLink>
          </>
        }
        extra={<StatsRow />}
        labels={[
          { icon: "code", text: "Developers", position: "top-left" },
          {
            icon: "sparkles",
            tone: "orange",
            text: "AI & Data",
            position: "mid-right",
            phase: 1,
          },
          { icon: "pen", text: "Designers", position: "bottom-left", phase: 2 },
        ]}
      />
      <FieldsGrid />
      <Benefits />
      <Audience />
      <HowToJoin />
      <Spotlight />
      <PartnersStrip />
      <div className="container">
        <CtaStrip
          title={t.home.hiringTitle}
          text={t.home.hiringText}
          action={
            <ButtonLink href="/for-companies#submit">
              {t.home.hiringButton}
            </ButtonLink>
          }
        />
      </div>
      <FinalCta />
    </>
  );
}
