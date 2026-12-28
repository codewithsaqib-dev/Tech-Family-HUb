import type { FieldDef } from "@/lib/formkit";
import { FIELDS } from "@/lib/constants";
import type { ContentKind } from "@/types/phase3";

export const CONTENT: Record<ContentKind, { title: string; text: string; hasPage: boolean }> = {
  blog: { title: "Blog", text: "Tech tips, guides and roadmaps from the team.", hasPage: true },
  news: { title: "Tech news digest", text: "A short weekly summary of tech news for Pakistan.", hasPage: true },
  resource: { title: "Resources", text: "Curated free courses, PDFs, tools and videos by field.", hasPage: false },
  project_idea: { title: "Project ideas", text: "Project ideas for students, by level.", hasPage: false },
  open_source: { title: "Open source", text: "Beginner-friendly issues on real open-source projects.", hasPage: false },
  partner: { title: "Partners", text: "Universities, software houses and companies we work with.", hasPage: false },
  faq: { title: "FAQ", text: "Common questions.", hasPage: false },
};

const LEVEL = { name: "level", label: "Level", type: "select" as const, options: [
  { value: "beginner", label: "Beginner" }, { value: "intermediate", label: "Intermediate" }, { value: "advanced", label: "Advanced" }] };

export function contentFields(kind: ContentKind): FieldDef[] {
  const base: FieldDef[] = [
    { name: "title", label: kind === "faq" ? "Question" : kind === "partner" ? "Name" : "Title", type: "text", required: true, max: 200, span: 2 },
    { name: "slug", label: "Link name", type: "text", required: true, max: 120, hint: "letters, numbers, hyphens" },
    { name: "status", label: "Status", type: "select", required: true, options: [{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }] },
  ];
  const field: FieldDef = { name: "field", label: "Field", type: "select", options: FIELDS };
  const tags: FieldDef = { name: "tags", label: "Tags", type: "tags", maxItems: 10 };
  switch (kind) {
    case "blog":
    case "news":
      return [...base, { name: "summary", label: "Summary", type: "textarea", max: 500, rows: 2 }, { name: "body", label: "Text (## heading, - list, **bold**, [link](https://...))", type: "textarea", required: true, max: 50000, rows: 14 },
        { name: "image_id", label: "Cover image", type: "file", kind: "content_image", accept: "image/*" }, field, tags];
    case "resource":
      return [...base, { name: "url", label: "Link", type: "url", required: true, max: 500 }, { name: "summary", label: "Why it is good", type: "textarea", max: 500, rows: 2 },
        { name: "format", label: "Format", type: "select", options: ["Course", "Video", "PDF", "Tool", "Article", "Book"].map((v) => ({ value: v, label: v })) },
        { name: "free", label: "Free", type: "checkbox" }, field, LEVEL, tags];
    case "project_idea":
      return [...base, { name: "summary", label: "Idea in one line", type: "textarea", required: true, max: 500, rows: 2 }, { name: "body", label: "Features to build", type: "textarea", max: 50000 }, field, LEVEL, tags];
    case "open_source":
      return [...base, { name: "url", label: "Issue link", type: "url", required: true, max: 500 }, { name: "repo", label: "Repository", type: "text", max: 200 },
        { name: "language", label: "Language", type: "text", max: 40 }, { name: "summary", label: "What to do", type: "textarea", max: 500, rows: 2 }, field, LEVEL, tags];
    case "partner":
      return [...base, { name: "url", label: "Website", type: "url", max: 500 }, { name: "image_id", label: "Logo (used with their permission)", type: "file", kind: "logo", accept: "image/*" },
        { name: "summary", label: "Short description", type: "textarea", max: 500, rows: 2 }, { name: "partner_type", label: "Type", type: "select", options: [{ value: "university", label: "University" }, { value: "company", label: "Company / software house" }, { value: "other", label: "Other" }] },
        { name: "sort", label: "Order", type: "number", min: 0, max: 999 }];
    case "faq":
      return [...base, { name: "body", label: "Answer", type: "textarea", required: true, max: 5000 }, { name: "sort", label: "Order", type: "number", min: 0, max: 999 }];
  }
}

export const EXTRA_KEYS = ["format", "free", "repo", "language", "partner_type"];
