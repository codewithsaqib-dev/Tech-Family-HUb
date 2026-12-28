import type { FieldDef } from "@/lib/formkit";
import { FIELDS } from "@/lib/constants";
import type { PostKind } from "@/types/phase3";

export const BOARD: Record<PostKind, { title: string; text: string; new: string; approval?: boolean }> = {
  question: { title: "Q&A", text: "Ask coding and career questions. Upvote good answers; the asker marks the correct one.", new: "Ask a question" },
  discussion: { title: "Forums", text: "Open discussions by field: AI, web, cybersecurity, design and more.", new: "Start a discussion" },
  showcase: { title: "Showcase", text: "Projects from the community. Get feedback on your work.", new: "Share a project", approval: true },
  teamup: { title: "Team-up", text: "Looking for teammates for a hackathon or project? Post here.", new: "Find teammates" },
  story: { title: "Success stories", text: "Got a job or a first client? Share it to inspire others.", new: "Share a story", approval: true },
  review: { title: "Company reviews", text: "Honest experiences of internships and jobs. Shown after admin review.", new: "Review a company", approval: true },
  feedback: { title: "Feedback box", text: "Ideas and suggestions for the team. Only admins see them.", new: "Send feedback" },
};

const common: FieldDef[] = [
  { name: "title", label: "Title", type: "text", required: true, max: 200, span: 2 },
  { name: "body", label: "Details", type: "textarea", required: true, max: 10000 },
];

export function postFields(kind: PostKind, companies: Array<{ value: string; label: string }> = []): FieldDef[] {
  const field: FieldDef = { name: "field", label: "Field", type: "select", options: FIELDS };
  const tags: FieldDef = { name: "tags", label: "Tags", type: "tags", maxItems: 8 };
  switch (kind) {
    case "question":
    case "discussion":
      return [...common, field, tags];
    case "showcase":
      return [...common, { name: "link_url", label: "Project link", type: "url", max: 300 }, { name: "tech_stack", label: "Tech stack", type: "tags", maxItems: 15 },
        { name: "image_id", label: "Screenshot", type: "file", kind: "showcase", accept: "image/*" }, field];
    case "teamup":
      return [...common, { name: "skills_needed", label: "Skills needed", type: "tags", required: true, maxItems: 15 }, field];
    case "story":
      return [...common, { name: "consent", label: "The person in this story agreed to share it", type: "checkbox", required: true }];
    case "review":
      return [
        { name: "company_id", label: "Company", type: "select", required: true, options: companies },
        { name: "rating", label: "Rating", type: "select", required: true, options: [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: "★".repeat(n) })) },
        { name: "role", label: "Your role there", type: "text", max: 80, placeholder: "Intern, Junior developer..." },
        ...common,
      ];
    default:
      return common;
  }
}
