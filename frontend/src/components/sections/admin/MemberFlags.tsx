"use client";

import { useState } from "react";
import { BadgeCheck, Star } from "lucide-react";
import { peopleApi } from "@/lib/endpoints/career";
import { errorMessage } from "@/lib/api";
import type { User } from "@/types";
import { Button } from "@/components/ui/Button";

const CAREER_ROLES = ["student", "professional", "freelancer", "client"];

/** #18 verified member badge and #60 member spotlight, from the admin members table. */
export function MemberFlags({ user, onChange }: { user: User; onChange: (u: User) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  if (!CAREER_ROLES.includes(user.role) || !user.profile) return null;
  const p = user.profile;

  const toggle = async (flag: "verified" | "spotlight") => {
    const on = flag === "verified" ? !p.verified_at : !p.spotlight_at;
    let note: string | undefined;
    if (flag === "verified" && on && !window.confirm(`Give ${user.full_name} the Verified member badge? Check their LinkedIn or GitHub first.`)) return;
    if (flag === "spotlight" && on) {
      const text = window.prompt("Why is this member in the spotlight? (shown on the home page)", "");
      if (text === null) return;
      note = text;
    }
    setBusy(flag);
    try {
      await peopleApi.adminFlag(user.id, flag, on, note);
      const now = new Date().toISOString();
      onChange({ ...user, profile: { ...p, ...(flag === "verified" ? { verified_at: on ? now : null } : { spotlight_at: on ? now : null }) } });
    } catch (err) {
      window.alert(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <span className="mr-1 inline-flex gap-1">
      <Button size="sm" variant="ghost" loading={busy === "verified"} onClick={() => toggle("verified")} aria-pressed={Boolean(p.verified_at)} title="Verified member badge (#18)">
        <BadgeCheck aria-hidden="true" className={p.verified_at ? "h-4 w-4 text-sunset" : "h-4 w-4"} />
        <span className="sr-only">{p.verified_at ? "Remove verified badge" : "Verify member"}</span>
      </Button>
      <Button size="sm" variant="ghost" loading={busy === "spotlight"} onClick={() => toggle("spotlight")} aria-pressed={Boolean(p.spotlight_at)} title="Member spotlight (#60)" disabled={!p.username}>
        <Star aria-hidden="true" className={p.spotlight_at ? "h-4 w-4 text-sunset" : "h-4 w-4"} />
        <span className="sr-only">{p.spotlight_at ? "Remove from spotlight" : "Spotlight member"}</span>
      </Button>
    </span>
  );
}
