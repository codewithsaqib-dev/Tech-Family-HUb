/* #35 Career Profile: the form for each section and how an item is summarised in the list. */
import type { FieldDef, FormValues } from "@/lib/formkit";
import type { EntryKind, JsonRecord } from "@/types/career";

const opt = (pairs: Array<[string, string]>) =>
  pairs.map(([value, label]) => ({ value, label }));

export const EDUCATION_LEVELS = opt([
  ["matric", "Matric / O Level / equivalent"],
  ["intermediate", "Intermediate / FSc / FA / ICS / A Level"],
  ["diploma", "Diploma (DAE etc.)"],
  ["bachelors", "Bachelors"],
  ["masters", "Masters"],
  ["mphil", "MPhil"],
  ["phd", "PhD"],
]);
export const GENDERS = opt([
  ["male", "Male"],
  ["female", "Female"],
  ["other", "Other"],
  ["prefer_not", "Prefer not to say"],
]);
export const EMPLOYMENT = opt([
  ["employed", "Currently employed"],
  ["unemployed", "Not employed (looking for a job)"],
  ["student", "Student"],
  ["freelancer", "Freelancer"],
]);
export const WORK_STATUS = opt([
  ["open_to_work", "Open to work"],
  ["hiring", "Hiring"],
  ["freelance", "Available for freelance"],
  ["not_looking", "Not looking right now"],
]);
export const WORK_STATUS_LABEL: Record<string, string> = Object.fromEntries(
  WORK_STATUS.map((o) => [o.value, o.label]),
);
export const SKILL_LEVELS = opt([
  ["beginner", "Beginner"],
  ["intermediate", "Intermediate"],
  ["expert", "Expert"],
]);
export const LANGUAGE_LEVELS = opt([
  ["basic", "Basic"],
  ["fluent", "Fluent"],
  ["native", "Native"],
]);
export const SUGGESTED_SKILLS = [
  "HTML", "CSS", "JavaScript", "TypeScript", "React", "Next.js", "Tailwind CSS",
  "Python", "FastAPI", "Django", "Node.js", "SQL", "PostgreSQL", "Git",
  "Flexbox", "Grid", "Prompt engineering", "Data engineering", "Canva designing",
  "Figma", "Web analyst", "Project management", "Flutter", "Java", "C++",
];
export const SUGGESTED_LANGUAGES = ["Urdu", "Pashto", "English", "Punjabi", "Sindhi", "Arabic"];

const notInProgress = (v: FormValues) => v.status !== "in_progress";
const notCurrent = (v: FormValues) => v.current !== true;

export const ENTRY_FIELDS: Record<EntryKind, FieldDef[]> = {
  education: [
    { name: "level", label: "Level", type: "select", required: true, options: EDUCATION_LEVELS },
    {
      name: "education_type", label: "Education type", type: "select", required: true,
      options: opt([["higher", "Higher Education"], ["tvet", "Technical & Vocational (TVET)"]]),
    },
    { name: "degree", label: "Degree or subject", type: "text", required: true, max: 120, placeholder: "BS Software Engineering" },
    { name: "institute", label: "Institute", type: "text", required: true, max: 120 },
    { name: "country", label: "Country", type: "text", required: true, max: 120, placeholder: "Pakistan" },
    { name: "province", label: "Province / state", type: "text", max: 80 },
    { name: "district", label: "District", type: "text", max: 80 },
    { name: "city", label: "City", type: "text", max: 80 },
    { name: "start_date", label: "Start date", type: "date", required: true },
    {
      name: "status", label: "Status", type: "select", required: true,
      options: opt([["completed", "Completed"], ["in_progress", "Present / in progress"], ["dropped", "Dropped out"]]),
    },
    { name: "end_date", label: "End date", type: "date", required: true, showIf: notInProgress },
    { name: "marks", label: "Marks or CGPA", type: "text", max: 30, placeholder: "3.4 / 4" },
    { name: "file_id", label: "Degree or certificate (private)", type: "file", kind: "education_doc" },
  ],
  certificate: [
    { name: "name", label: "Course or diploma", type: "text", required: true, max: 120 },
    { name: "organization", label: "Organization", type: "text", required: true, max: 120 },
    { name: "certificate_number", label: "Certificate number", type: "text", max: 60 },
    { name: "issue_date", label: "Issue date", type: "date" },
    { name: "start_date", label: "Start date", type: "date" },
    { name: "duration_months", label: "Duration (months)", type: "number", min: 0, max: 120 },
    { name: "status", label: "Status", type: "select", required: true, options: opt([["completed", "Completed"], ["ongoing", "Ongoing"]]) },
    { name: "location", label: "Location", type: "text", max: 120, placeholder: "Online, or city and country" },
    { name: "file_id", label: "Certificate file (private)", type: "file", kind: "certificate" },
  ],
  experience: [
    { name: "title", label: "Job title", type: "text", required: true, max: 120 },
    { name: "organization", label: "Organization / company", type: "text", required: true, max: 120 },
    {
      name: "job_type", label: "Job type", type: "select", required: true,
      options: opt([["full_time", "Full-time"], ["part_time", "Part-time"], ["internship", "Internship"], ["freelance", "Freelance"], ["contract", "Contract"]]),
    },
    { name: "location", label: "Location", type: "text", max: 120 },
    { name: "is_remote", label: "Remote", type: "checkbox" },
    { name: "start_date", label: "Start date", type: "date", required: true },
    { name: "current", label: "I currently work here", type: "checkbox" },
    { name: "end_date", label: "End date", type: "date", showIf: notCurrent },
    { name: "description", label: "What you did", type: "textarea", max: 2000 },
  ],
  honor: [
    { name: "title", label: "Award, competition or activity", type: "text", required: true, max: 120 },
    { name: "issuer", label: "Given by / organised by", type: "text", max: 120 },
    { name: "date", label: "Date", type: "date" },
    { name: "description", label: "Short description", type: "textarea", max: 2000 },
  ],
  project: [
    { name: "title", label: "Project name", type: "text", required: true, max: 120 },
    { name: "url", label: "Link", type: "url", max: 300 },
    { name: "tech_stack", label: "Tech stack", type: "tags", maxItems: 15, placeholder: "React, Tailwind CSS" },
    { name: "description", label: "Description", type: "textarea", max: 2000 },
  ],
};

export const ENTRY_TITLES: Record<EntryKind, { title: string; add: string; empty: string }> = {
  education: { title: "Education", add: "Add education", empty: "Add your school, college and university." },
  certificate: { title: "Certificates & diplomas", add: "Add certificate", empty: "Courses and diplomas you completed or are doing." },
  experience: { title: "Work experience", add: "Add experience", empty: "Jobs, internships and freelance work." },
  honor: { title: "Activities & honors", add: "Add activity", empty: "Awards, competitions, hackathons, volunteering, societies." },
  project: { title: "Portfolio projects", add: "Add project", empty: "Projects you built, with links." },
};

const s = (v: unknown) => (typeof v === "string" ? v : "");
const month = (v: unknown) => {
  const t = s(v);
  if (!t) return "";
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? t : d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
};

export function dateRange(d: JsonRecord): string {
  const start = month(d.start_date);
  const ongoing = d.current === true || d.status === "in_progress" || d.status === "ongoing";
  const end = ongoing ? "Present" : month(d.end_date);
  return [start, end].filter(Boolean).join(" – ");
}

export function entrySummary(kind: EntryKind, d: JsonRecord): { title: string; sub: string; meta: string } {
  switch (kind) {
    case "education":
      return { title: s(d.degree), sub: s(d.institute), meta: [dateRange(d), s(d.marks)].filter(Boolean).join(" · ") };
    case "certificate":
      return { title: s(d.name), sub: s(d.organization), meta: [month(d.issue_date), d.status === "ongoing" ? "Ongoing" : ""].filter(Boolean).join(" · ") };
    case "experience":
      return { title: s(d.title), sub: [s(d.organization), d.is_remote ? "Remote" : s(d.location)].filter(Boolean).join(" · "), meta: dateRange(d) };
    case "honor":
      return { title: s(d.title), sub: s(d.issuer), meta: month(d.date) };
    case "project":
      return { title: s(d.title), sub: Array.isArray(d.tech_stack) ? d.tech_stack.join(", ") : "", meta: s(d.url) };
  }
}

export const RESUME_COLORS = ["blue", "teal", "green", "orange", "rose", "slate"] as const;
export const RESUME_SECTIONS = opt([
  ["summary", "Summary"],
  ["experience", "Experience"],
  ["education", "Education"],
  ["certificate", "Certificates & courses"],
  ["skills", "Skills"],
  ["languages", "Languages"],
  ["honor", "Honors & activities"],
  ["project", "Projects"],
  ["links", "Links"],
]);
