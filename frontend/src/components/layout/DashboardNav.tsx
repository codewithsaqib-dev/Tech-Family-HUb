"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  Bookmark,
  Briefcase,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Eye,
  FileSearch,
  FileText,
  Flag,
  GraduationCap,
  Handshake,
  History,
  IdCard,
  Inbox,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  MessagesSquare,
  Newspaper,
  PlusCircle,
  Settings,
  ShieldCheck,
  Star,
  UserCog,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { POSTER_ROLES } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { canAdmin, canCompany } from "@/lib/auth";
import type { AdminPermission, User } from "@/types";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Admin area or exact permission this needs (#9, Fix List 2 #2). "super" = Super Admin only. */
  needs?: AdminPermission | "super";
  /** Fix List 2 #17: what a company team member needs to see this item (the owner sees everything). */
  company?: string | string[];
}

function itemsFor(user: User): NavItem[] {
  const role = user.role;
  if (role === "admin") {
    const all: NavItem[] = [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/monthly-report", label: "Monthly report", icon: BarChart3 },
      { href: "/admin/members", label: "Members", icon: Users, needs: "members" },
      { href: "/admin/opportunities", label: "Opportunities", icon: Briefcase, needs: "opportunities" },
      { href: "/admin/freelance", label: "Freelance", icon: Handshake, needs: "opportunities" },
      { href: "/admin/companies", label: "Companies", icon: Building2, needs: "companies" },
      { href: "/admin/watchlist", label: "Watch list", icon: Eye, needs: "companies.watchlist" },
      { href: "/admin/reports", label: "Reports", icon: Flag, needs: "reports" },
      { href: "/admin/messages", label: "Contact messages", icon: Inbox, needs: "messages" },
      { href: "/admin/community", label: "Community", icon: MessagesSquare, needs: "community" },
      { href: "/admin/tests", label: "Skill tests", icon: ClipboardCheck, needs: "community.tests" },
      { href: "/admin/events", label: "Events", icon: CalendarDays, needs: "events" },
      { href: "/admin/content", label: "Content & site texts", icon: Newspaper, needs: "content" },
      { href: "/admin/announcements", label: "Announcement bar", icon: Megaphone, needs: "announcements" },
      { href: "/admin/team", label: "Team & roles", icon: ShieldCheck, needs: "super" },
      { href: "/admin/activity", label: "Activity log", icon: History, needs: "super" },
      { href: "/dashboard/messages", label: "My messages", icon: MessageSquare },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ];
    return all.filter((i) => !i.needs || canAdmin(user, i.needs));
  }
  if (role === "company") {
    const all: NavItem[] = [
      { href: "/dashboard/company", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/company/post", label: "Post an opportunity", icon: PlusCircle, company: "jobs.post" },
      { href: "/dashboard/company/profile", label: "Company profile", icon: Building2, company: "profile.view" },
      { href: "/dashboard/company/team", label: "Team & roles", icon: UserPlus, company: "owner" },
      { href: "/dashboard/company/shortlist", label: "Talent list", icon: Bookmark, company: "talent.view" },
      { href: "/dashboard/company/certificates", label: "Internship certificates", icon: Award, company: "certificates.issue" },
      { href: "/dashboard/tests", label: "Skill tests", icon: ClipboardCheck, company: "tests.manage" },
      { href: "/dashboard/freelance", label: "Freelance projects", icon: Handshake, company: "jobs.post" },
      { href: "/dashboard/messages", label: "Messages", icon: MessageSquare, company: "messages.reply" },
      { href: "/dashboard/events", label: "Events", icon: CalendarDays },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ];
    return all.filter((i) => {
      if (!i.company) return true;
      if (i.company === "owner") return !user.company_owner_id;
      const needs = Array.isArray(i.company) ? i.company : [i.company];
      return needs.some((n) => canCompany(user, n));
    });
  }
  if (POSTER_ROLES.includes(role)) {
    // Client / business.
    return [
      { href: "/dashboard/company", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/company/post", label: "Post an opportunity", icon: PlusCircle },
      { href: "/dashboard/freelance", label: "Freelance projects", icon: Handshake },
      { href: "/dashboard/career", label: "My profile page", icon: IdCard },
      { href: "/dashboard/messages", label: "Messages", icon: MessageSquare },
      { href: "/dashboard/events", label: "Events", icon: CalendarDays },
      { href: "/dashboard/profile", label: "Edit profile", icon: UserCog },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ];
  }
  // Fix List 2 #20: students, professionals and freelancers each get their own menu. Career profile, Resume
  // builder, Messages, Events and Settings stay the same for all three.
  const overview: NavItem = { href: "/dashboard", label: "Overview", icon: LayoutDashboard };
  const shared: Record<string, NavItem> = {
    career: { href: "/dashboard/career", label: "Career profile", icon: IdCard },
    resume: { href: "/dashboard/career/resume", label: "Resume builder", icon: FileText },
    cv: { href: "/dashboard/cv-review", label: "CV review", icon: FileSearch },
    applications: { href: "/dashboard/applications", label: "My applications", icon: ClipboardList },
    freelance: { href: "/dashboard/freelance", label: "Freelance", icon: Handshake },
    messages: { href: "/dashboard/messages", label: "Messages", icon: MessageSquare },
    tests: { href: "/dashboard/tests", label: "Skill tests", icon: Award },
    events: { href: "/dashboard/events", label: "Events", icon: CalendarDays },
    mentorship: { href: "/dashboard/mentorship", label: "Mentorship", icon: GraduationCap },
    ambassador: { href: "/dashboard/ambassador", label: "Campus ambassador", icon: Star },
    interviews: { href: "/interviews", label: "Interview experiences", icon: MessagesSquare },
    profile: { href: "/dashboard/profile", label: "Edit profile", icon: UserCog },
    settings: { href: "/dashboard/settings", label: "Settings", icon: Settings },
  };
  const order: Record<string, string[]> = {
    student: ["career", "resume", "cv", "applications", "tests", "mentorship", "ambassador", "events", "interviews", "messages", "freelance", "profile", "settings"],
    professional: ["career", "resume", "applications", "mentorship", "tests", "interviews", "messages", "events", "cv", "freelance", "profile", "settings"],
    freelancer: ["freelance", "career", "resume", "messages", "applications", "tests", "events", "mentorship", "cv", "interviews", "profile", "settings"],
  };
  return [overview, ...(order[role] ?? order.student!).map((k) => shared[k]!)];
}

/** The item whose link is the longest match for this page (so /dashboard/career/resume lights only "Resume"). */
function activeHref(items: NavItem[], pathname: string): string | null {
  let best: string | null = null;
  for (const { href } of items) {
    if ((pathname === href || pathname.startsWith(`${href}/`)) && (!best || href.length > best.length)) best = href;
  }
  return best;
}

/** Fix List 2 #1/#6: a vertical list. `collapsed` shows only the icons (the name is the tooltip and the
 *  screen-reader label). */
export function DashboardNav({ user, collapsed = false, onNavigate }: { user: User; collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items = itemsFor(user);
  const current = activeHref(items, pathname);

  return (
    <nav aria-label="Dashboard">
      <ul className="flex flex-col gap-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === current;
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={collapsed ? label : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-tile text-sm transition",
                  collapsed ? "justify-center px-0" : "px-3",
                  active
                    ? "bg-electric/10 text-electric"
                    : "text-ink hover:bg-white/5 hover:text-white",
                )}
              >
                <Icon
                  aria-hidden="true"
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                />
                <span className={cn(collapsed && "sr-only")}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
