import {
  Briefcase,
  Building2,
  GraduationCap,
  Handshake,
  Laptop,
  type LucideIcon,
} from "lucide-react";
import type { SignupRole } from "@/types";

/** Step 1 of sign-up (#26): what the person is. The form in step 2 changes with this choice. */
export interface SignupRoleOption {
  role: SignupRole;
  title: string;
  text: string;
  icon: LucideIcon;
  /** Label of the "institution" field for this role. */
  institutionLabel: string;
  institutionPlaceholder: string;
  institutionRequired: boolean;
  fieldsLabel: string;
  /** Members only. Fix List 2 #15: empty for companies and clients (each job has its own level). */
  levelLabel: string | null;
  /** Fix List 2 #15: "I'm looking for" is not asked of companies. */
  askLookingFor: boolean;
}

export const SIGNUP_ROLE_OPTIONS: ReadonlyArray<SignupRoleOption> = [
  {
    role: "student",
    title: "Student",
    text: "Find internships, mentors and people to learn with.",
    icon: GraduationCap,
    institutionLabel: "University / College",
    institutionPlaceholder: "e.g. University of Swat",
    institutionRequired: false,
    fieldsLabel: "My Fields",
    levelLabel: "Experience Level",
    askLookingFor: true,
  },
  {
    role: "professional",
    title: "Professional",
    text: "Grow your career, mentor others and find better jobs.",
    icon: Briefcase,
    institutionLabel: "Current company (optional)",
    institutionPlaceholder: "Where you work now",
    institutionRequired: false,
    fieldsLabel: "My Fields",
    levelLabel: "Experience Level",
    askLookingFor: true,
  },
  {
    role: "freelancer",
    title: "Freelancer",
    text: "Get clients, show your work and team up on projects.",
    icon: Laptop,
    institutionLabel: "Agency / brand (optional)",
    institutionPlaceholder: "Your freelance name or agency",
    institutionRequired: false,
    fieldsLabel: "My Fields",
    levelLabel: "Experience Level",
    askLookingFor: true,
  },
  {
    role: "company",
    title: "Company / Software House",
    text: "Post verified jobs and internships. Admin checks your company first.",
    icon: Building2,
    institutionLabel: "Company / Software House name",
    institutionPlaceholder: "Registered company name",
    institutionRequired: true,
    fieldsLabel: "Fields you hire for",
    levelLabel: null,
    askLookingFor: false,
  },
  {
    role: "client",
    title: "Client / Business",
    text: "Hire freelancers and talent for your projects.",
    icon: Handshake,
    institutionLabel: "Business name",
    institutionPlaceholder: "Your business or shop name",
    institutionRequired: true,
    fieldsLabel: "Fields you need help with",
    levelLabel: null,
    askLookingFor: true,
  },
];

export function signupOption(role: SignupRole): SignupRoleOption {
  return (
    SIGNUP_ROLE_OPTIONS.find((o) => o.role === role) ?? SIGNUP_ROLE_OPTIONS[0]!
  );
}
