import { cn } from "@/lib/cn";
import type { ResumeData } from "@/lib/resume";
import type { ResumeSettings } from "@/types/career";

/* Literal class names so Tailwind keeps them in the build. */
const BLUE = { text: "text-blue-700", border: "border-blue-700", bg: "bg-blue-700" };
const ACCENT: Record<string, { text: string; border: string; bg: string }> = {
  blue: BLUE,
  teal: { text: "text-teal-700", border: "border-teal-700", bg: "bg-teal-700" },
  green: { text: "text-green-700", border: "border-green-700", bg: "bg-green-700" },
  orange: { text: "text-orange-700", border: "border-orange-700", bg: "bg-orange-700" },
  rose: { text: "text-rose-700", border: "border-rose-700", bg: "bg-rose-700" },
  slate: { text: "text-slate-700", border: "border-slate-700", bg: "bg-slate-700" },
};
const FONT: Record<string, string> = { sans: "font-sans", serif: "font-serif", mono: "font-mono" };

/** The resume as paper: white page, printable (Download PDF uses the browser's print). */
export function ResumePreview({ data, settings }: { data: ResumeData; settings: Required<ResumeSettings> }) {
  const a = ACCENT[settings.color] ?? BLUE;
  const creative = settings.template === "creative";
  const classic = settings.template === "classic";
  return (
    <article id="resume-sheet" className={cn("mx-auto min-h-[60rem] max-w-[52rem] bg-snow text-slate-800 shadow-card", FONT[settings.font])}>
      <header className={cn("px-10 py-8", creative && cn(a.bg, "text-snow"), classic && "text-center")}>
        <h2 className={cn("text-3xl font-bold", creative ? "text-snow" : a.text)}>{data.name}</h2>
        {data.headline && <p className={cn("mt-1 italic", creative ? "text-snow/90" : "text-slate-600")}>{data.headline}</p>}
        <p className={cn("mt-2 text-sm", creative ? "text-snow/85" : "text-slate-600")}>{data.contact.join(" · ")}</p>
      </header>
      <div className="px-10 pb-10">
        {data.summary && (
          <section className="mt-6">
            <h3 className={cn("border-b-2 pb-1 text-sm font-bold uppercase tracking-wider", a.text, a.border, classic && "text-center")}>Summary</h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{data.summary}</p>
          </section>
        )}
        {data.sections.map((sec) => (
          <section key={sec.key} className="mt-6">
            <h3 className={cn("border-b-2 pb-1 text-sm font-bold uppercase tracking-wider", a.text, a.border, classic && "text-center")}>{sec.title}</h3>
            {sec.items.map((i, n) => (
              <div key={n} className="mt-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="break-words font-semibold">{i.title}</p>
                  {i.meta && <p className="text-sm text-slate-500">{i.meta}</p>}
                </div>
                {i.sub && <p className="text-sm text-slate-600">{i.sub}</p>}
                {i.text && <p className="mt-1 whitespace-pre-line text-sm">{i.text}</p>}
              </div>
            ))}
          </section>
        ))}
      </div>
    </article>
  );
}
