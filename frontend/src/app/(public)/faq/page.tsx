import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/constants";
import { FadeUp } from "@/components/motion/FadeUp";
import { fetchContentList } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Common questions about joining Tech Family Hub, posting jobs and verified opportunities.",
};

const FAQS: ReadonlyArray<{ q: string; a: React.ReactNode }> = [
  {
    q: "Is Tech Family Hub free?",
    a: "Yes. Joining is free for everyone, and companies post opportunities for free.",
  },
  {
    q: "How do I join?",
    a: (
      <>
        Press <strong className="text-white">Login / Sign up</strong>, choose
        what describes you (student, professional, freelancer, company or
        client) and fill the short form. Then join our WhatsApp Community from
        your dashboard.
      </>
    ),
  },
  {
    q: 'What does "verified" mean?',
    a: "Our team checks every opportunity before it goes live, and again whenever it is edited. Company accounts are also checked before they can post.",
  },
  {
    q: "How do I post a job or internship?",
    a: (
      <>
        Sign up as a company or client. Company accounts are verified by our
        team first. Then use{" "}
        <Link href="/for-companies#submit" className="text-link">
          Post an opportunity
        </Link>
        . Posts usually go live within 24-48 hours.
      </>
    ),
  },
  {
    q: "Someone asked me for money for a job. What should I do?",
    a: (
      <>
        Do not pay. Press Report on the post and read{" "}
        <Link href="/stay-safe" className="text-link">
          how to stay safe from job scams
        </Link>
        .
      </>
    ),
  },
  {
    q: "Who can see my phone number and email?",
    a: "Only our admins. They are never shown publicly.",
  },
  {
    q: "I forgot my password.",
    a: (
      <>
        Use{" "}
        <Link href="/forgot-password" className="text-link">
          Forgot password
        </Link>{" "}
        on the login page. You can change your password any time from Settings.
      </>
    ),
  },
  {
    q: "How do I delete my account?",
    a: "Go to Dashboard → Settings → Delete account. It removes everything and cannot be undone.",
  },
];

export default async function FaqPage() {
  /* #106 admins can manage FAQ items; the built-in list is the fallback. */
  const cms = await fetchContentList("faq");
  const faqs: ReadonlyArray<{ q: string; a: React.ReactNode }> = cms.length
    ? cms.map((c) => ({ q: c.title, a: c.body ?? "" }))
    : FAQS;
  return (
    <section className="container max-w-[760px] py-12 md:py-16">
      <FadeUp>
        <h1 className="hero-title">Frequently asked questions</h1>
        <p className="mt-4 text-[15px] text-ink">
          Can&apos;t find your answer?{" "}
          <Link href="/contact" className="text-link">
            Contact us
          </Link>{" "}
          or email{" "}
          <a href={`mailto:${SITE.email}`} className="text-link">
            {SITE.email}
          </a>
          .
        </p>
      </FadeUp>
      <FadeUp delay={0.1} className="mt-8">
        <div className="space-y-3">
          {faqs.map((f) => (
            <details
              key={f.q}
              className="glass-card group p-5 [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-heading text-base font-semibold text-white">
                {f.q}
                <span
                  aria-hidden="true"
                  className="text-electric transition group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink">{f.a}</p>
            </details>
          ))}
        </div>
      </FadeUp>
    </section>
  );
}
