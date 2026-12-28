"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { NAV_LINKS, NAV_MORE_LINKS } from "@/lib/constants";
import { homeForRole } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { isActivePath } from "@/lib/nav";
import { ButtonLink } from "@/components/ui/ButtonLink";
import type { User } from "@/types";
import { LanguageSwitch } from "@/components/layout/LanguageSwitch";
import { DisplaySettings } from "@/components/layout/DisplaySettings";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useLang } from "@/components/providers/LangProvider";

/** Phones: the full list of pages (main and "More"), then language, display settings and theme. */
export function MobileMenu({
  open,
  pathname,
  user,
}: {
  open: boolean;
  pathname: string;
  user: User | null;
}) {
  const { t } = useLang();
  const links = [{ href: "/", label: "Home" }, ...NAV_LINKS, ...NAV_MORE_LINKS];
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id="mobile-menu"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25 }}
          className="thin-scroll max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-line bg-midnight lg:hidden"
        >
          <ul className="container grid grid-cols-2 gap-x-3 py-3">
            {links.map((link) => {
              const active = isActivePath(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-12 items-center rounded-tile px-3 text-[15px] transition hover:bg-white/5",
                      active ? "text-electric" : "text-ink",
                    )}
                  >
                    {t.nav[link.href] ?? link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="container flex flex-col gap-2 pb-5">
            <div className="flex flex-wrap items-center gap-1">
              <LanguageSwitch />
              <DisplaySettings withLabel />
              <ThemeToggle />
            </div>
            {user ? (
              <ButtonLink href={homeForRole(user.role)} fullWidth>
                {t.dashboard}
              </ButtonLink>
            ) : (
              <ButtonLink href="/login" variant="join" fullWidth>
                {t.loginSignup}
              </ButtonLink>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
