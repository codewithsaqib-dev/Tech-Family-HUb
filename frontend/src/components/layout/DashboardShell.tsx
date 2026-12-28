"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { canAccess, homeForRole } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { useAuth } from "@/hooks/useAuth";
import { Logo } from "@/components/layout/Logo";
import { DashboardNav } from "@/components/layout/DashboardNav";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { NotificationBell } from "@/components/sections/inbox/NotificationBell";
import { TwoFactorGate } from "@/components/sections/dashboard/TwoFactorGate";

const SIDEBAR_KEY = "thf_sidebar";

/** Every dashboard (admin, company, client, student, professional, freelancer) uses this shell.
 *  Fix List 2 #1: the sidebar has its own height and scrollbar, so it stays in place while the page scrolls.
 *  Fix List 2 #6: it can be closed to icons only (remembered on this device); on phones it slides in over the page. */
export function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [leaving, setLeaving] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === "closed");
    } catch {
      /* storage blocked: keep it open */
    }
  }, []);

  useEffect(() => setDrawer(false), [pathname]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawer]);

  const toggleSidebar = () => {
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(SIDEBAR_KEY, c ? "open" : "closed");
      } catch {
        /* ignore */
      }
      return !c;
    });
  };

  // The API is the real gate; this keeps the UI in step when a session has expired.
  useEffect(() => {
    if (loading || leaving) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (!canAccess(pathname, user.role))
      router.replace(homeForRole(user.role));
  }, [loading, leaving, user, pathname, router]);

  const handleLogout = async () => {
    setLeaving(true);
    await logout();
    router.replace("/");
    router.refresh();
  };

  if (loading || !user || !canAccess(pathname, user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted">
        <Spinner className="h-6 w-6" label="Loading your dashboard" />
      </div>
    );
  }

  const websiteLink = (compact: boolean) => (
    <Link
      href="/"
      title={compact ? "View website" : undefined}
      className={cn(
        "mt-2 flex min-h-11 items-center gap-3 rounded-tile text-sm text-muted transition hover:bg-white/5 hover:text-white",
        compact ? "justify-center px-0" : "px-3",
      )}
    >
      <ExternalLink aria-hidden="true" className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
      <span className={cn(compact && "sr-only")}>View website</span>
    </Link>
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-midnight/85 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="btn btn-ghost h-11 w-11 px-0 lg:hidden"
              aria-label="Open the dashboard menu"
              aria-expanded={drawer}
              aria-controls="dashboard-drawer"
              onClick={() => setDrawer(true)}
            >
              <Menu aria-hidden="true" className="h-5 w-5" />
            </button>
            <button
              type="button"
              className="btn btn-ghost hidden h-11 w-11 px-0 lg:inline-flex"
              aria-label={collapsed ? "Open the sidebar" : "Close the sidebar"}
              aria-pressed={!collapsed}
              title={collapsed ? "Open the sidebar" : "Close the sidebar"}
              onClick={toggleSidebar}
            >
              {collapsed ? (
                <PanelLeftOpen aria-hidden="true" className="rtl-flip h-5 w-5" />
              ) : (
                <PanelLeftClose aria-hidden="true" className="rtl-flip h-5 w-5" />
              )}
            </button>
            <Logo />
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <NotificationBell />
            <div className="hidden text-right md:block">
              <p className="text-sm font-medium text-white">{user.full_name}</p>
              <p className="text-xs text-muted">{user.email}</p>
            </div>
            <Badge tone={user.role === "admin" ? "verified" : "blue"}>
              {user.role_title || ROLE_LABEL[user.role]}
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              loading={leaving}
              aria-label="Log out"
            >
              {!leaving && <LogOut aria-hidden="true" className="h-4 w-4" />}
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Phones and tablets: the menu slides in over the page. */}
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div
              key="shade"
              className="fixed inset-0 z-40 bg-night/60 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              key="drawer"
              id="dashboard-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Dashboard menu"
              className="thin-scroll fixed inset-y-0 start-0 z-50 w-72 max-w-[85vw] overflow-y-auto border-e border-line bg-midnight p-4 lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.22 }}
            >
              <div className="mb-3 flex items-center justify-between">
                <Logo />
                <button type="button" className="btn btn-ghost h-11 w-11 px-0" aria-label="Close the menu" onClick={() => setDrawer(false)}>
                  <X aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
              <DashboardNav user={user} onNavigate={() => setDrawer(false)} />
              {websiteLink(false)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div
        className={cn(
          "container grid gap-6 py-6 lg:gap-8 lg:py-10",
          collapsed ? "lg:grid-cols-[56px_1fr]" : "lg:grid-cols-[220px_1fr]",
        )}
      >
        <aside
          className="thin-scroll hidden lg:sticky lg:top-24 lg:block lg:h-[calc(100vh-7.5rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:pe-1"
          aria-label="Sidebar"
        >
          <DashboardNav user={user} collapsed={collapsed} />
          {websiteLink(collapsed)}
        </aside>
        <main id="main" className="min-w-0">
          <TwoFactorGate>{children}</TwoFactorGate>
        </main>
      </div>
    </div>
  );
}
