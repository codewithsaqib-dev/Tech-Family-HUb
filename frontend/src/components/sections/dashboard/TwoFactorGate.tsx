"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ShieldCheck, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { TwoFactorCard } from "@/components/sections/dashboard/TwoFactorCard";

const NUDGE_KEY = "thf_2fa_nudge";
/** After the cross is pressed, ask again only after this many days. */
const ASK_AGAIN_DAYS = 5;

function dismissedRecently(userId: string): boolean {
  try {
    const raw = window.localStorage.getItem(`${NUDGE_KEY}:${userId}`);
    if (!raw) return false;
    return Date.now() - Number(raw) < ASK_AGAIN_DAYS * 24 * 3600 * 1000;
  } catch {
    return false;
  }
}

/** Fix List 2 #3: two-factor login is optional for everyone. Instead of a "turn this on first" page, a small
 *  notice asks after login, with "Turn on" and a cross to close it. Closed, it comes back after a few days;
 *  never once two-factor login is on. (Only if the server is set to force it, REQUIRE_2FA_STAFF=true, does the
 *  old setup page still show.) */
export function TwoFactorGate({ children }: { children: ReactNode }) {
  const { user, refreshUser } = useAuth();
  const [flagged, setFlagged] = useState(false);
  const [showNudge, setShowNudge] = useState(false);

  useEffect(() => {
    const on = () => { setFlagged(true); void refreshUser(); };
    window.addEventListener("thf:2fa-required", on);
    return () => window.removeEventListener("thf:2fa-required", on);
  }, [refreshUser]);

  useEffect(() => {
    setShowNudge(Boolean(user && !user.two_factor_enabled && !dismissedRecently(user.id)));
  }, [user]);

  const forced = user && !user.two_factor_enabled && (user.two_factor_required || flagged);
  if (forced) {
    return (
      <>
        <DashboardHeader title="One more step" text="Turn on two-factor login to keep this account and our members safe." />
        <TwoFactorCard forced />
      </>
    );
  }

  const close = () => {
    if (user) {
      try {
        window.localStorage.setItem(`${NUDGE_KEY}:${user.id}`, String(Date.now()));
      } catch {
        /* ignore */
      }
    }
    setShowNudge(false);
  };

  return (
    <>
      {showNudge && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-card border border-electric/30 bg-electric/10 p-4 text-sm"
        >
          <ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-electric" />
          <div className="flex-1">
            <p className="font-medium text-white">Do you want to turn on two-factor login?</p>
            <p className="mt-0.5 text-muted">
              It keeps your account safe even if someone learns your password. You can turn it on now or later in Settings.
            </p>
            <Link href="/dashboard/settings#two-factor" onClick={close} className="btn btn-primary btn-sm mt-3">
              Turn on
            </Link>
          </div>
          <button type="button" onClick={close} className="btn btn-ghost h-9 w-9 shrink-0 px-0" aria-label="Close, ask me later">
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}
      {children}
    </>
  );
}
