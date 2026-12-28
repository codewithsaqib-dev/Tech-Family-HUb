"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff } from "lucide-react";
import { companyApi } from "@/lib/endpoints/jobs";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";

/** #57 / #74: follow a company (or member) to get a bell notification when they post. */
export function FollowButton({ targetId, initial, onChange }: { targetId: string; initial: boolean; onChange?: (followers: number) => void }) {
  const { user } = useAuth();
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  if (user?.id === targetId || user?.company_owner_id === targetId) return null;
  return (
    <Button
      size="sm"
      variant={on ? "outline" : "primary"}
      loading={busy}
      aria-pressed={on}
      onClick={async () => {
        if (!user) return router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        setBusy(true);
        try {
          const r = await companyApi.follow(targetId, !on);
          setOn(r.following);
          onChange?.(r.followers);
        } finally {
          setBusy(false);
        }
      }}
    >
      {on ? <BellOff aria-hidden="true" className="h-4 w-4" /> : <Bell aria-hidden="true" className="h-4 w-4" />}
      {on ? "Following" : "Follow"}
    </Button>
  );
}
