/* 35-8 Resume generator: data shaping shared by the on-screen preview and the HTML download. */
import { dateRange } from "@/lib/career";
import type { Career, Entry, ResumeSettings } from "@/types/career";

export const DEFAULT_RESUME: Required<ResumeSettings> = {
  template: "modern",
  color: "blue",
  font: "sans",
  summary: null,
  sections: ["summary", "experience", "education", "certificate", "skills", "languages", "honor", "project", "links"],
  show_phone: true,
  show_email: true,
  show_address: false,
};

export const HEX: Record<string, string> = {
  blue: "#1d4ed8",
  teal: "#0f766e",
  green: "#15803d",
  orange: "#c2410c",
  rose: "#be123c",
  slate: "#334155",
};

export interface ResumeData {
  name: string;
  headline: string | null;
  contact: string[];
  summary: string | null;
  sections: Array<{ key: string; title: string; items: Array<{ title: string; sub?: string; meta?: string; text?: string }> }>;
}

const SECTION_TITLE: Record<string, string> = {
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  certificate: "Certificates & courses",
  skills: "Skills",
  languages: "Languages",
  honor: "Honors & activities",
  project: "Projects",
  links: "Links",
};

const str = (v: unknown) => (typeof v === "string" ? v : "");

function entryItems(entries: Entry[], kind: string) {
  return entries
    .filter((e) => e.kind === kind)
    .map(({ data: d }) => {
      switch (kind) {
        case "experience":
          return { title: `${str(d.title)}, ${str(d.organization)}`, meta: dateRange(d), text: str(d.description) };
        case "education":
          return { title: str(d.degree), sub: str(d.institute), meta: [dateRange(d), str(d.marks)].filter(Boolean).join(" · ") };
        case "certificate":
          return { title: str(d.name), sub: str(d.organization), meta: str(d.issue_date).slice(0, 7) };
        case "honor":
          return { title: str(d.title), sub: str(d.issuer), text: str(d.description) };
        default:
          return {
            title: str(d.title),
            sub: Array.isArray(d.tech_stack) ? d.tech_stack.join(", ") : "",
            meta: str(d.url),
            text: str(d.description),
          };
      }
    });
}

export function buildResume(c: Career, s: Required<ResumeSettings>): ResumeData {
  const contact = [
    s.show_email ? c.email : "",
    s.show_phone ? (c.phone ?? c.whatsapp ?? "") : "",
    [s.show_address ? c.address : "", c.city, c.country].filter(Boolean).join(", "),
    c.username ? `techfamilyhub.com/u/${c.username}` : "",
  ].filter(Boolean);
  const sections: ResumeData["sections"] = [];
  for (const key of s.sections) {
    if (key === "summary") continue;
    let items: ResumeData["sections"][number]["items"] = [];
    if (key === "skills") items = c.skills.length ? [{ title: c.skills.map((x) => x.name + (x.level ? ` (${x.level})` : "")).join(", ") }] : [];
    else if (key === "languages") items = c.languages.length ? [{ title: c.languages.map((x) => `${x.name} (${x.level})`).join(", ") }] : [];
    else if (key === "links")
      items = [c.linkedin_url, c.github_url, c.portfolio_url, c.other_url, ...c.extra_links.map((l) => l.url)]
        .filter((x): x is string => Boolean(x))
        .map((u) => ({ title: u }));
    else items = entryItems(c.entries, key);
    if (items.length) sections.push({ key, title: SECTION_TITLE[key] ?? key, items });
  }
  return {
    name: c.full_name,
    headline: c.headline,
    contact,
    summary: s.sections.includes("summary") ? (s.summary || c.bio) : null,
    sections,
  };
}

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A standalone web page of the resume (HTML download). */
export function resumeHtml(r: ResumeData, s: Required<ResumeSettings>): string {
  const color = HEX[s.color] ?? HEX.blue;
  const font = s.font === "serif" ? "Georgia, serif" : s.font === "mono" ? "Consolas, monospace" : "Arial, Helvetica, sans-serif";
  const body = r.sections
    .map(
      (sec) =>
        `<section><h2>${esc(sec.title)}</h2>${sec.items
          .map(
            (i) =>
              `<div class="item"><div class="row"><strong>${esc(i.title)}</strong>${i.meta ? `<span>${esc(i.meta)}</span>` : ""}</div>${
                i.sub ? `<div class="sub">${esc(i.sub)}</div>` : ""
              }${i.text ? `<p>${esc(i.text)}</p>` : ""}</div>`,
          )
          .join("")}</section>`,
    )
    .join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.name)} - Resume</title>
<style>body{font-family:${font};color:#1f2937;max-width:800px;margin:32px auto;padding:0 24px;line-height:1.5}h1{color:${color};margin:0;font-size:30px}
.headline{font-style:italic;margin:4px 0}.contact{color:#4b5563;font-size:14px}h2{color:${color};text-transform:uppercase;font-size:14px;letter-spacing:.06em;border-bottom:2px solid ${color};padding-bottom:4px;margin-top:24px}
.item{margin:10px 0}.row{display:flex;justify-content:space-between;gap:12px}.row span,.sub{color:#4b5563;font-size:14px}p{margin:4px 0;white-space:pre-line}</style></head><body>
<h1>${esc(r.name)}</h1>${r.headline ? `<div class="headline">${esc(r.headline)}</div>` : ""}<div class="contact">${r.contact.map(esc).join(" · ")}</div>
${r.summary ? `<section><h2>Summary</h2><p>${esc(r.summary)}</p></section>` : ""}${body}</body></html>`;
}
