"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Megaphone, Pause, Play, X } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useLang } from "@/components/providers/LangProvider";
import type { PublicAnnouncement } from "@/types";

const DISMISSED_KEY = "thf_announcement_dismissed";

/** The set of live announcements, so a new one shows again after the visitor closed the bar. */
const signature = (items: PublicAnnouncement[]) => items.map((a) => a.id).sort().join(",");

function Item({ a, hidden = false }: { a: PublicAnnouncement; hidden?: boolean }) {
  const external = a.link?.startsWith("http");
  return (
    <span className="whitespace-nowrap">
      {a.message}
      {a.link && (
        <>
          {" "}
          {external ? (
            <a href={a.link} target="_blank" rel="noopener noreferrer" className="text-link font-medium" tabIndex={hidden ? -1 : undefined}>
              Learn more
            </a>
          ) : (
            <Link href={a.link} className="text-link font-medium" tabIndex={hidden ? -1 : undefined}>
              Learn more
            </Link>
          )}
        </>
      )}
    </span>
  );
}

/** #21 the admin's site-wide messages. Fix List 2 #9: several run along the bar one after another like a TV news
 *  ticker; it pauses under the mouse, on focus or with the pause button. With "Reduce motion", low-data mode or
 *  the device's reduce-motion setting it shows one line at a time instead. Each visitor can close it. */
export function AnnouncementBar() {
  const { prefs } = useLang();
  const [items, setItems] = useState<PublicAnnouncement[] | null>(null);
  const [still, setStill] = useState(false);
  const [paused, setPaused] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api.announcement
      .all()
      .then((list) => {
        if (cancelled || !list.length) return;
        let dismissed: string | null = null;
        try {
          dismissed = window.localStorage.getItem(DISMISSED_KEY);
        } catch {
          /* storage blocked: always show */
        }
        if (dismissed !== signature(list)) setItems(list);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    setStill(reduce || prefs.calm || prefs.lowdata);
  }, [prefs.calm, prefs.lowdata]);

  // One line at a time: move on every 8 seconds unless paused.
  const count = items?.length ?? 0;
  useEffect(() => {
    if (!still || paused || count < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), 8000);
    return () => window.clearInterval(id);
  }, [still, paused, count]);

  if (!items) return null;

  const close = () => {
    try {
      window.localStorage.setItem(DISMISSED_KEY, signature(items));
    } catch {
      /* ignore */
    }
    setItems(null);
  };

  const ticker = !still && items.length > 1;
  // Long enough to read on a phone: about 7 seconds per message.
  const duration = `${Math.max(18, items.length * 9)}s`;
  const current = items[index % items.length]!;

  return (
    <div role="region" aria-label="Announcements" className="border-b border-electric/30 bg-electric/10">
      <div className="container flex min-h-11 items-center gap-2 py-1.5 text-sm text-ink">
        <Megaphone aria-hidden="true" className="h-4 w-4 shrink-0 text-electric" />

        {ticker ? (
          <div
            className="ticker min-w-0 flex-1 overflow-hidden"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            {/* Screen readers get the plain list once; the moving copy is hidden from them. */}
            <ul className="sr-only">
              {items.map((a) => (
                <li key={a.id}><Item a={a} /></li>
              ))}
            </ul>
            <div
              aria-hidden="true"
              className={cn("ticker-track", paused && "ticker-paused")}
              style={{ animationDuration: duration }}
            >
              {[0, 1].map((copy) => (
                <span key={copy} className="flex shrink-0 items-center">
                  {items.map((a) => (
                    <span key={`${copy}-${a.id}`} className="flex items-center">
                      <Item a={a} hidden />
                      <span className="px-6 text-electric">•</span>
                    </span>
                  ))}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <p className="min-w-0 flex-1" aria-live={items.length > 1 ? "polite" : undefined}>
            <Item a={current} />
            {items.length > 1 && <span className="ms-2 text-xs text-muted">({(index % items.length) + 1}/{items.length})</span>}
          </p>
        )}

        {still && items.length > 1 && (
          <>
            <button type="button" className="btn btn-ghost h-9 w-9 px-0" aria-label="Previous announcement"
              onClick={() => setIndex((i) => (i - 1 + items.length) % items.length)}>
              <ChevronLeft aria-hidden="true" className="rtl-flip h-4 w-4" />
            </button>
            <button type="button" className="btn btn-ghost h-9 w-9 px-0" aria-label="Next announcement"
              onClick={() => setIndex((i) => (i + 1) % items.length)}>
              <ChevronRight aria-hidden="true" className="rtl-flip h-4 w-4" />
            </button>
          </>
        )}
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="btn btn-ghost h-9 w-9 px-0"
            aria-label={paused ? "Play announcements" : "Pause announcements"}
            aria-pressed={paused}
          >
            {paused ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}
          </button>
        )}
        <button type="button" onClick={close} className="btn btn-ghost h-9 w-9 px-0" aria-label="Close announcements">
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
