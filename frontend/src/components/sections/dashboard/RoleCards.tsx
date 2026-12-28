"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  FileSearch,
  Flame,
  GraduationCap,
  Handshake,
  MessagesSquare,
  Package,
  ShieldAlert,
  Star,
  ThumbsUp,
} from "lucide-react";
import { jobsApi } from "@/lib/endpoints/jobs";
import { communityApi } from "@/lib/endpoints/community";
import { contentApi } from "@/lib/endpoints/content";
import { eventsApi } from "@/lib/endpoints/events";
import { freelanceApi } from "@/lib/endpoints/freelance";
import { testsApi } from "@/lib/endpoints/tests";
import { careerApi } from "@/lib/endpoints/career";
import { featuresApi } from "@/lib/endpoints/fixlist2";
import { salaryText } from "@/lib/jobs";
import { cn } from "@/lib/cn";
import type { Opportunity, User } from "@/types";
import type { ClientProjectItem, EventItem, GigItem, GigOrderItem, MentorshipItem, OwnTest, ProposalItem, RoadmapItem } from "@/types/phase3";
import type { Streak } from "@/types/fixlist2";
import { Card } from "@/components/ui/Card";

function CardHead({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="font-heading text-base font-semibold text-white">{title}</h2>
      {href && <Link href={href} className="shrink-0 text-sm text-electric hover:underline">{link ?? "See all"}</Link>}
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: ReactNode; href: string }) {
  return (
    <Link href={href} className="rounded-tile border border-line p-3 transition hover:border-electric/50">
      <p className="font-heading text-xl font-bold text-white">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </Link>
  );
}

/** Fix List 2 #20: jobs, ordered for the member's kind. Students see internships and entry-level jobs first,
 *  professionals jobs at their level, freelancers freelance work. */
export function JobsCard({ user, focus }: { user: User; focus: "entry" | "level" | "freelance" }) {
  const [items, setItems] = useState<Opportunity[] | null>(null);
  useEffect(() => {
    jobsApi.forMe().then(setItems).catch(() => setItems([]));
  }, []);
  if (!items) return null;
  const level = user.profile?.level ?? null;
  const rank = (o: Opportunity) => {
    if (focus === "entry") return o.type === "internship" || o.level === "intern" || o.level === "beginner" ? 0 : 1;
    if (focus === "freelance") return o.type === "freelance" ? 0 : 1;
    return o.level && o.level === level ? 0 : o.level ? 2 : 1;
  };
  const list = [...items].sort((a, b) => rank(a) - rank(b)).slice(0, 6);
  const title = focus === "entry" ? "Internships & entry-level jobs" : focus === "level" ? "Jobs at your level" : "Jobs";
  return (
    <Card>
      <CardHead title={title} href={focus === "entry" ? "/opportunities?type=internship" : "/opportunities"} link="All opportunities" />
      {list.length === 0 ? (
        <p className="text-sm text-muted">No open jobs in your fields right now. Add more fields in Edit profile.</p>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((o) => (
            <li key={o.id} className="py-2">
              <Link href={`/opportunities/${o.id}`} className="block hover:underline">
                <p className="text-sm text-white">{o.title}</p>
                <p className="text-xs text-muted">{[o.company_name, o.location, o.level ? o.level[0]!.toUpperCase() + o.level.slice(1) : null, salaryText(o)].filter(Boolean).join(" · ")}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Student: learning roadmaps and skill tests. */
export function LearningCard() {
  const [maps, setMaps] = useState<RoadmapItem[] | null>(null);
  useEffect(() => {
    contentApi.myRoadmaps().then(setMaps).catch(() => setMaps([]));
  }, []);
  return (
    <Card>
      <CardHead title="Learning" href="/learn?tab=roadmaps" link="Roadmaps" />
      {maps && maps.length > 0 ? (
        <ul className="space-y-3">
          {maps.slice(0, 3).map((r) => {
            const pct = r.steps.length ? Math.round((r.done.length * 100) / r.steps.length) : 0;
            return (
              <li key={r.id}>
                <Link href={`/learn/roadmaps/${r.slug}`} className="text-sm text-white hover:underline">{r.title}</Link>
                <progress className="progress mt-1" max={100} value={pct} aria-label={`${r.title}: ${pct}% done`} />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">Pick a roadmap and tick steps as you learn. Every step counts for your streak.</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/learn?tab=roadmaps" className="btn btn-outline btn-sm"><BookOpen aria-hidden="true" className="h-4 w-4" /> Roadmaps</Link>
        <Link href="/dashboard/tests" className="btn btn-outline btn-sm"><Award aria-hidden="true" className="h-4 w-4" /> Skill tests</Link>
      </div>
    </Card>
  );
}

/** Student: find a mentor, campus ambassador, events at (or near) their university. */
export function StudentCommunityCard({ user }: { user: User }) {
  const [events, setEvents] = useState<EventItem[] | null>(null);
  useEffect(() => {
    eventsApi.list("upcoming").then(setEvents).catch(() => setEvents([]));
  }, []);
  const uni = (user.profile?.institution ?? "").toLowerCase();
  const city = (user.profile?.city ?? "").toLowerCase();
  const near = (events ?? []).filter(
    (e) => (uni && `${e.location} ${e.title}`.toLowerCase().includes(uni.slice(0, 20))) || (city && (e.city ?? "").toLowerCase() === city),
  );
  return (
    <Card>
      <CardHead title="Grow with the community" />
      <div className="grid gap-2 sm:grid-cols-2">
        <Link href="/community/mentors" className="flex items-center gap-2 rounded-tile border border-line p-3 text-sm text-ink hover:border-electric/50">
          <GraduationCap aria-hidden="true" className="h-5 w-5 text-electric" /> Find a mentor
        </Link>
        <Link href="/dashboard/ambassador" className="flex items-center gap-2 rounded-tile border border-line p-3 text-sm text-ink hover:border-electric/50">
          <Star aria-hidden="true" className="h-5 w-5 text-sunset" /> Become a campus ambassador
        </Link>
      </div>
      <p className="mt-4 text-sm font-medium text-white">Events at your university and city</p>
      {near.length ? (
        <ul className="mt-2 space-y-1.5">
          {near.slice(0, 3).map((e) => (
            <li key={e.id}>
              <Link href={`/events/${e.slug}`} className="flex items-center gap-2 text-sm text-ink hover:text-white">
                <CalendarDays aria-hidden="true" className="h-4 w-4 text-electric" /> {e.title}
                <span className="text-xs text-muted">{new Date(e.starts_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted">
          No events near you yet. See the <Link href="/events/map" className="text-link">events map</Link>.
        </p>
      )}
    </Card>
  );
}

/** Professional: mentoring requests received, skill tests they made, endorsements and community answers. */
export function ProfessionalCard() {
  const [sessions, setSessions] = useState<MentorshipItem[] | null>(null);
  const [tests, setTests] = useState<OwnTest[] | null>(null);
  const [endorsements, setEndorsements] = useState<number | null>(null);
  useEffect(() => {
    communityApi.sessions().then(setSessions).catch(() => setSessions([]));
    testsApi.mine().then(setTests).catch(() => setTests([]));
    careerApi
      .get()
      .then((c) => setEndorsements(Object.values(c.endorsements ?? {}).reduce((a, b) => a + b, 0)))
      .catch(() => setEndorsements(0));
  }, []);
  const pending = (sessions ?? []).filter((s) => s.status === "pending").length;
  return (
    <Card>
      <CardHead title="Your professional work" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Mentoring requests waiting" value={sessions ? pending : "…"} href="/dashboard/mentorship" />
        <Stat label="Skill tests you made" value={tests ? tests.length : "…"} href="/dashboard/tests" />
        <Stat label="Endorsements" value={endorsements ?? "…"} href="/dashboard/career?tab=skills" />
        <Stat label="Community answers" value={<MessagesSquare aria-hidden="true" className="h-6 w-6 text-electric" />} href="/community?tab=question" />
      </div>
      <p className="mt-3 text-xs text-muted">
        Recommendations from colleagues show on your public profile.{" "}
        <Link href="/dashboard/career?tab=recommendations" className="text-link">Ask for one</Link>
      </p>
    </Card>
  );
}

/** Freelancer: freelance first. Open client projects, proposals, services and requests, availability, invoices. */
export function FreelanceGlanceCard() {
  const [projects, setProjects] = useState<ClientProjectItem[] | null>(null);
  const [proposals, setProposals] = useState<ProposalItem[] | null>(null);
  const [gigs, setGigs] = useState<GigItem[] | null>(null);
  const [orders, setOrders] = useState<GigOrderItem[] | null>(null);
  useEffect(() => {
    freelanceApi.projects({}).then(setProjects).catch(() => setProjects([]));
    freelanceApi.myProposals().then(setProposals).catch(() => setProposals([]));
    freelanceApi.myGigs().then(setGigs).catch(() => setGigs([]));
    freelanceApi.orders().then(setOrders).catch(() => setOrders([]));
  }, []);
  const ratings = (gigs ?? []).filter((g) => g.rating != null);
  const avg = ratings.length ? (ratings.reduce((a, g) => a + (g.rating ?? 0), 0) / ratings.length).toFixed(1) : "–";
  return (
    <Card>
      <CardHead title="Freelance" href="/dashboard/freelance" link="Open freelance" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Proposals sent" value={proposals ? proposals.filter((p) => p.status !== "withdrawn").length : "…"} href="/dashboard/freelance?tab=proposals" />
        <Stat label="Your services" value={gigs ? gigs.length : "…"} href="/dashboard/freelance?tab=gigs" />
        <Stat label="Service requests" value={orders ? orders.filter((o) => o.status === "requested").length : "…"} href="/dashboard/freelance?tab=orders" />
        <Stat label="Rating" value={avg} href="/dashboard/freelance?tab=gigs" />
      </div>
      <p className="mt-4 text-sm font-medium text-white">Open client projects</p>
      {projects && projects.length ? (
        <ul className="mt-2 divide-y divide-line">
          {projects.slice(0, 4).map((p) => (
            <li key={p.id} className="py-2">
              <Link href={`/freelance/projects/${p.id}`} className="flex items-center gap-2 text-sm text-ink hover:text-white">
                <Briefcase aria-hidden="true" className="h-4 w-4 shrink-0 text-electric" /> {p.title}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted">No open projects right now.</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/dashboard/freelance?tab=availability" className="btn btn-outline btn-sm"><Handshake aria-hidden="true" className="h-4 w-4" /> Availability</Link>
        <Link href="/dashboard/freelance?tab=invoices" className="btn btn-outline btn-sm"><Package aria-hidden="true" className="h-4 w-4" /> Invoices</Link>
      </div>
    </Card>
  );
}

/** Fix List 2 #26: daily streak and points. Counts real work, not just opening the site. */
export function StreakCard({ className }: { className?: string }) {
  const [s, setS] = useState<Streak | null>(null);
  useEffect(() => {
    featuresApi.streak().then(setS).catch(() => setS(null));
  }, []);
  if (!s) return null;
  const days = ["", "", "", "", "", "", "Today"];
  return (
    <Card as="section" aria-labelledby="streak-title" className={className}>
      <div className="flex items-center gap-3">
        <Flame aria-hidden="true" className={cn("h-8 w-8", s.current ? "text-sunset" : "text-muted")} />
        <div>
          <h2 id="streak-title" className="font-heading text-lg font-semibold text-white">
            {s.current ? `${s.current} day${s.current === 1 ? "" : "s"} in a row` : "Start a streak today"}
          </h2>
          <p className="text-xs text-muted">Best {s.best} · {s.points_total} points</p>
        </div>
      </div>
      <ol className="mt-3 grid grid-cols-7 gap-1" aria-label="The last 7 days">
        {s.last_7.map((on, i) => (
          <li key={i} className="text-center">
            <span className={cn("mx-auto block h-3 w-full rounded-full", on ? "bg-sunset" : "bg-white/10")} aria-label={on ? "Active" : "Not active"} />
            <span className="text-[10px] text-muted">{days[i]}</span>
          </li>
        ))}
      </ol>
      {!s.today_done && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-electric">What counts today?</summary>
          <ul className="mt-1 list-disc pl-5 text-xs text-muted">
            {s.how.map((h) => <li key={h}>{h}</li>)}
          </ul>
        </details>
      )}
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Streak badges">
        {s.badges.map((b) => (
          <li key={b.key} className={cn("badge", b.earned ? "badge-verified" : "bg-white/5 text-muted")} title={b.earned ? "Earned" : `Reach ${b.days} days in a row`}>
            <ThumbsUp aria-hidden="true" className="h-3 w-3" /> {b.label}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Short links to the new tools (CV review, scam checker, interview experiences). */
export function ToolsCard() {
  const tools: Array<[string, string, typeof FileSearch]> = [
    ["/dashboard/cv-review", "Review my CV", FileSearch],
    ["/scam-check", "Check a job for scams", ShieldAlert],
    ["/interviews", "Interview experiences", MessagesSquare],
    ["/dashboard/tests", "Skill tests", ClipboardCheck],
  ];
  return (
    <Card>
      <CardHead title="Tools" />
      <ul className="grid gap-2 sm:grid-cols-2">
        {tools.map(([href, label, Icon]) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-2 rounded-tile border border-line p-3 text-sm text-ink hover:border-electric/50 hover:text-white">
              <Icon aria-hidden="true" className="h-5 w-5 text-electric" /> {label}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
