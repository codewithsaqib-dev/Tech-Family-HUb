"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Settings2 } from "lucide-react";
import { PREFS_COOKIE, PREF_KEYS, prefsClasses, prefsToCookie, setCookie, type PrefKey, type Prefs } from "@/lib/prefs";
import { applyTheme, storedChoice, type ThemeChoice } from "@/lib/theme";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Modal } from "@/components/ui/Modal";
import { Radio } from "@/components/ui/Radio";
import { useLang } from "@/components/providers/LangProvider";

/** #128 low-data mode, #129 accessibility settings and #5 theme. Fix List 2 #8: a small gear icon in the
 *  header (no words); `withLabel` shows the words too, for the mobile menu. */
export function DisplaySettings({ withLabel = false, className }: { withLabel?: boolean; className?: string }) {
  const { t, prefs } = useLang();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Prefs>(prefs);
  const [theme, setTheme] = useState<ThemeChoice>("system");
  const labels: Record<PrefKey, [string, string?]> = {
    lowdata: [t.prefs.lowData, t.prefs.lowDataHint],
    large: [t.prefs.large],
    contrast: [t.prefs.contrast],
    calm: [t.prefs.calm],
    underline: [t.prefs.underline],
  };
  const save = () => {
    setCookie(PREFS_COOKIE, prefsToCookie(v));
    applyTheme(theme);
    // Apply at once, then let the server render match.
    const html = document.documentElement;
    PREF_KEYS.forEach((k) => html.classList.remove(`pref-${k}`));
    prefsClasses(v).split(" ").filter(Boolean).forEach((c) => html.classList.add(c));
    setOpen(false);
    router.refresh();
  };
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setV(prefs);
          setTheme(storedChoice());
          setOpen(true);
        }}
        aria-label={t.header.settings}
        title={t.header.settings}
        className={cn(
          withLabel
            ? "inline-flex min-h-11 items-center gap-2 rounded-tile px-3 text-sm text-ink transition hover:bg-white/5 hover:text-white"
            : "btn btn-ghost h-11 w-11 px-0",
          className,
        )}
      >
        <Settings2 aria-hidden="true" className="h-[18px] w-[18px]" />
        {withLabel && <span>{t.header.settings}</span>}
      </button>
      <Modal open={open} title={t.prefs.title} onClose={() => setOpen(false)}>
        <p className="mb-4 text-sm text-muted">{t.prefs.intro}</p>
        <fieldset className="mb-4">
          <legend className="label">{t.theme.title}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {(["system", "light", "dark"] as const).map((k) => (
              <Radio key={k} id={`theme-${k}`} name="theme" checked={theme === k} onChange={() => setTheme(k)} label={t.theme[k]} />
            ))}
          </div>
        </fieldset>
        <ul className="space-y-2">
          {PREF_KEYS.map((k) => (
            <li key={k}>
              <Checkbox id={`pref-${k}`} checked={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.checked })}
                label={<>{labels[k][0]}{labels[k][1] && <span className="block text-xs text-muted">{labels[k][1]}</span>}</>} />
            </li>
          ))}
        </ul>
        <div className="mt-5 flex gap-2">
          <Button onClick={save}>{t.prefs.save}</Button>
          <Button variant="ghost" onClick={() => setOpen(false)}>{t.prefs.close}</Button>
        </div>
      </Modal>
    </>
  );
}
