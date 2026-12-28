import type { Metadata } from "next";
import { SITE } from "@/lib/constants";
import { FadeUp } from "@/components/motion/FadeUp";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "What Tech Family Hub collects, why, and how to delete your data.",
};

const SECTIONS: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: "What we collect",
    body: "The details you give in our forms: name, email, WhatsApp number (optional), city, university or company, tech fields, experience level and profile links.",
  },
  {
    title: "Why we collect it",
    body: "To run the community, share relevant opportunities, and help members connect.",
  },
  {
    title: "What we never do",
    body: "We never sell your data. Your details are never shown publicly without your permission.",
  },
];

export default function PrivacyPage() {
  return (
    <section className="container max-w-[740px] py-12 md:py-16">
      <FadeUp>
        <h1 className="hero-title">Privacy Policy</h1>
        <p className="mt-4 text-sm text-muted">
          Last updated: {SITE.privacyUpdated}
        </p>
      </FadeUp>
      <FadeUp delay={0.1} className="mt-8">
        <article className="glass-card space-y-8 p-6 sm:p-8">
          {SECTIONS.map((s) => (
            <section key={s.title}>
              <h2 className="font-heading text-lg font-semibold text-white">
                {s.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink">{s.body}</p>
            </section>
          ))}
          <section>
            <h2 className="font-heading text-lg font-semibold text-white">
              Delete your data
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink">
              Delete your account yourself from Dashboard → Settings, or email{" "}
              <a href={`mailto:${SITE.email}`} className="text-link">
                {SITE.email}
              </a>{" "}
              and we will delete your details.
            </p>
          </section>
        </article>
      </FadeUp>
    </section>
  );
}
