import type { Career } from "@/types/career";

/** The ten Career Profile sections (Fix List 2 #19: shown as open-and-close sections, no longer a tab row). */
export const CAREER_TABS = [
  ["basics", "Basic info"],
  ["education", "Education"],
  ["certificate", "Certificates"],
  ["experience", "Experience"],
  ["skills", "Skills & languages"],
  ["honor", "Activities & honors"],
  ["project", "Portfolio"],
  ["freelance", "Freelance"],
  ["visibility", "Public profile"],
  ["recommendations", "Recommendations"],
] as const;
export type CareerTab = (typeof CAREER_TABS)[number][0];

const added = (n: number) => (n ? `${n} added` : "Not filled yet");

/** The note on a closed section: "2 added", "Not filled yet"... */
export function careerSummary(key: CareerTab, c: Career): string | undefined {
  switch (key) {
    case "basics":
      return c.headline && c.bio && c.date_of_birth ? "Filled" : "Not filled yet";
    case "education":
    case "certificate":
    case "experience":
    case "honor":
    case "project":
      return added(c.entries.filter((e) => e.kind === key).length);
    case "skills":
      return c.skills.length || c.languages.length
        ? `${c.skills.length} skills, ${c.languages.length} languages`
        : "Not filled yet";
    case "freelance":
      return c.freelance && Object.keys(c.freelance).length ? "Filled" : "Not filled yet";
    case "visibility":
      return c.is_public ? `Public${c.username ? `: /u/${c.username}` : ""}` : "Private";
    default:
      return undefined;
  }
}
