"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, MessageSquare } from "lucide-react";
import { notificationsApi } from "@/lib/endpoints/inbox";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useAuth } from "@/hooks/useAuth";
import { useInboxCounts } from "@/hooks/useInboxCounts";
import type { AppNotification } from "@/types/career";
import { Spinner } from "@/components/ui/Spinner";

/** #34 the bell, plus a Messages shortcut with the unread count (#42). */
export function NotificationBell() {
  const { user } = useAuth();
  const { counts, setCounts } = useInboxCounts(Boolean(user));
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!user) return null;

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      const list = await notificationsApi.list().catch(() => null);
      setItems(list?.items ?? []);
      if (list && list.unread > 0) {
        await notificationsApi.markRead().catch(() => undefined);
        setCounts((c) => ({ ...c, notifications: 0 }));
      }
    }
  };

  return (
    <div className="flex items-center gap-1">
      <Link
        href="/dashboard/messages"
        className="relative rounded-tile p-2 text-ink hover:bg-white/5 hover:text-white"
        aria-label={`Messages${counts.messages ? `, ${counts.messages} unread` : ""}`}
      >
        <MessageSquare aria-hidden="true" className="h-5 w-5" />
        {counts.messages > 0 && <Dot n={counts.messages} />}
      </Link>
      <div ref={box} className="relative">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-haspopup="true"
          className="relative rounded-tile p-2 text-ink hover:bg-white/5 hover:text-white"
          aria-label={`Notifications${counts.notifications ? `, ${counts.notifications} unread` : ""}`}
        >
          <Bell aria-hidden="true" className="h-5 w-5" />
          {counts.notifications > 0 && <Dot n={counts.notifications} />}
        </button>
        {open && (
          <div className="absolute right-0 z-50 mt-2 w-[min(92vw,360px)] rounded-card border border-line bg-card p-2 shadow-card">
            <p className="px-3 py-2 text-sm font-semibold text-white">Notifications</p>
            {!items ? (
              <div className="p-4"><Spinner /></div>
            ) : items.length === 0 ? (
              <p className="px-3 pb-3 text-sm text-muted">Nothing new.</p>
            ) : (
              <ul className="max-h-96 overflow-y-auto">
                {items.map((n) => {
                  const body = (
                    <>
                      <p className={cn("text-sm", n.read_at ? "text-ink" : "font-medium text-white")}>{n.title}</p>
                      {n.body && <p className="line-clamp-2 text-xs text-muted">{n.body}</p>}
                      <p className="mt-0.5 text-[11px] text-muted">{formatDate(n.created_at)}</p>
                    </>
                  );
                  return (
                    <li key={n.id}>
                      {n.link ? (
                        <Link href={n.link} onClick={() => setOpen(false)} className="block rounded-tile px-3 py-2 hover:bg-white/5">{body}</Link>
                      ) : (
                        <div className="px-3 py-2">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Dot({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-sunset px-1 text-[10px] font-bold leading-[18px] text-snow">
      {n > 9 ? "9+" : n}
    </span>
  );
}
