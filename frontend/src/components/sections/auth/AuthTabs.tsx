import Link from "next/link";
import { cn } from "@/lib/cn";
import { getDict } from "@/lib/i18n/server";

/** "Log in | Sign up" switch at the top of both pages, so one header button reaches both (#26). */
export function AuthTabs({ active }: { active: "login" | "signup" }) {
  const t = getDict();
  const tab = (key: "login" | "signup", href: string, label: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={cn(
        "flex min-h-11 flex-1 items-center justify-center rounded-tile text-sm font-semibold transition",
        active === key
          ? "bg-electric/15 text-electric"
          : "text-ink hover:bg-white/5 hover:text-white",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav
      aria-label="Log in or sign up"
      className="mx-auto mb-7 flex w-full max-w-[440px] gap-1 rounded-card border border-line bg-white/[0.03] p-1"
    >
      {tab("login", "/login", t.auth.login)}
      {tab("signup", "/join", t.auth.signup)}
    </nav>
  );
}
