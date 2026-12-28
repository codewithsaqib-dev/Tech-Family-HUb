"use client";

import { useCallback, useEffect, useState } from "react";
import { notificationsApi } from "@/lib/endpoints/inbox";

const EVERY_MS = 30_000;

/** Unread notifications and conversations, refreshed every 30 seconds while the tab is visible. */
export function useInboxCounts(enabled: boolean) {
  const [counts, setCounts] = useState({ notifications: 0, messages: 0 });
  const refresh = useCallback(() => {
    if (!enabled || document.visibilityState !== "visible") return;
    notificationsApi.counts().then(setCounts).catch(() => undefined);
  }, [enabled]);

  useEffect(() => {
    refresh();
    const t = window.setInterval(refresh, EVERY_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refresh]);

  return { counts, refresh, setCounts };
}
