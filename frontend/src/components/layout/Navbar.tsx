"use client";

import { NotificationBell } from "@/components/sections/inbox/NotificationBell";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronDown, Menu, X } from "lucide-react";
import { NAV_LINKS, NAV_MORE_LINKS } from "@/lib/constants";
import { homeForRole } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { isActivePath } from "@/lib/nav";
import { useAuth } from "@/hooks/useAuth";
import { Logo } from "@/components/layout/Logo";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { LanguageSwitch } from "@/components/layout/LanguageSwitch";
import { DisplaySettings } from "@/components/layout/DisplaySettings";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useLang } from "@/components/providers/LangProvider";
import { ButtonLink } from "@/components/ui/ButtonLink";

/** Fix List 2 #7: the five main links, then "More" for the rest. */
function MoreMenu({ pathname }: { pathname: string }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLLIElement>(null);
  const active = NAV_MORE_LINKS.some((l) => isActivePath(pathname, l.href));

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <li ref={box} className="relative">
      <button
        type="button"
        className={cn("nav-link gap-1", active && "text-electric")}
        aria-expanded={open}
        aria-controls="more-menu"
        onClick={() => setOpen((v) => !v)}
      >
        {t.header.more}
        <ChevronDown aria-hidden="true" className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul
          id="more-menu"
          className="glass-card absolute left-1/2 top-full z-50 mt-2 grid w-[28rem] -translate-x-1/2 grid-cols-2 gap-1 p-2"
        >
          {NAV_MORE_LINKS.map((link) => {
            const here = isActivePath(pathname, link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={here ? "page" : undefined}
                  className={cn(
                    "flex min-h-10 items-center rounded-tile px-3 text-sm transition hover:bg-white/5",
                    here ? "text-electric" : "text-ink hover:text-white",
                  )}
                >
                  {t.nav[link.href] ?? link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-midnight/85 backdrop-blur-md">
      <nav
        aria-label="Main"
        className="container flex h-16 items-center justify-between gap-4"
      >
        <Logo />

        <ul className="hidden items-center gap-5 lg:flex xl:gap-6">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="nav-link"
                aria-current={
                  isActivePath(pathname, link.href) ? "page" : undefined
                }
              >
                {t.nav[link.href] ?? link.label}
              </Link>
            </li>
          ))}
          <MoreMenu pathname={pathname} />
        </ul>

        <div className="hidden items-center gap-1 lg:flex">
          {user && <NotificationBell />}
          {user ? (
            <ButtonLink href={homeForRole(user.role)} size="sm">
              {t.dashboard}
            </ButtonLink>
          ) : (
            <ButtonLink href="/login" variant="join" size="sm">
              {t.loginSignup}
            </ButtonLink>
          )}
          {/* Fix List 2 #8: language, display settings and theme sit to the right of Login / Sign up. */}
          <LanguageSwitch compact className="ms-1" />
          <DisplaySettings />
          <ThemeToggle />
        </div>

        <button
          type="button"
          className="btn btn-ghost h-11 w-11 px-0 lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? t.closeMenu : t.openMenu}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </nav>

      <MobileMenu open={open} pathname={pathname} user={user} />
    </header>
  );
}
