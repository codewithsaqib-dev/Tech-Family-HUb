"use client";

import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface AccordionItem {
  key: string;
  title: ReactNode;
  /** Short note shown on the closed row, e.g. "2 added" or "not filled yet". */
  summary?: ReactNode;
  /** Rendered only while the section is open (closed sections cost nothing). */
  content: ReactNode | (() => ReactNode);
  icon?: ReactNode;
}

function readOpen(storageKey: string | undefined): string[] | null {
  if (!storageKey) return null;
  try {
    const raw = window.localStorage.getItem(`thf_acc:${storageKey}`);
    return raw ? (JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
}

/** Fix List 2 #19: sections one under another, each with an arrow (▾) on the right. Click to open, click again to
 *  close; several may be open at once, and the page remembers which were open (`storageKey`, on this device).
 *  Replaces long rows of tabs that had to be scrolled sideways on phones. `openKey` opens one section straight
 *  away (old links like ?tab=education). */
export function Accordion({
  items,
  storageKey,
  defaultOpen = [],
  openKey,
  className,
  onOpenChange,
}: {
  items: ReadonlyArray<AccordionItem>;
  storageKey?: string;
  defaultOpen?: ReadonlyArray<string>;
  openKey?: string | null;
  className?: string;
  onOpenChange?: (open: string[]) => void;
}) {
  const uid = useId();
  const [open, setOpen] = useState<string[]>([...defaultOpen]);

  // Restore what was open last time, then open the linked section (if any) and scroll to it.
  useEffect(() => {
    const saved = readOpen(storageKey);
    const next = new Set(saved ?? defaultOpen);
    if (openKey && items.some((i) => i.key === openKey)) next.add(openKey);
    setOpen([...next]);
    if (openKey) {
      window.requestAnimationFrame(() =>
        document.getElementById(`${uid}-${openKey}-head`)?.scrollIntoView({ block: "start", behavior: "smooth" }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on first show and when the linked section changes
  }, [storageKey, openKey]);

  const toggle = useCallback(
    (key: string) => {
      setOpen((cur) => {
        const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key];
        if (storageKey) {
          try {
            window.localStorage.setItem(`thf_acc:${storageKey}`, JSON.stringify(next));
          } catch {
            /* ignore */
          }
        }
        onOpenChange?.(next);
        return next;
      });
    },
    [storageKey, onOpenChange],
  );

  return (
    <div className={cn("space-y-3", className)}>
      {items.map((item) => {
        const isOpen = open.includes(item.key);
        const headId = `${uid}-${item.key}-head`;
        const panelId = `${uid}-${item.key}-panel`;
        return (
          <section key={item.key} className="glass-card overflow-hidden">
            <h2 className="m-0 text-base">
              <button
                type="button"
                id={headId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.key)}
                className="flex min-h-14 w-full scroll-mt-24 items-center gap-3 px-4 py-3 text-start transition hover:bg-white/[0.03] sm:px-5"
              >
                {item.icon}
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-[15px] font-semibold text-white">{item.title}</span>
                  {item.summary !== undefined && item.summary !== null && (
                    <span className="mt-0.5 block truncate text-xs font-normal text-muted">{item.summary}</span>
                  )}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn("h-5 w-5 shrink-0 text-muted transition-transform duration-200", isOpen && "rotate-180")}
                />
              </button>
            </h2>
            {isOpen && (
              <div id={panelId} role="region" aria-labelledby={headId} className="border-t border-line px-4 py-5 sm:px-5">
                {typeof item.content === "function" ? (item.content as () => ReactNode)() : item.content}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
