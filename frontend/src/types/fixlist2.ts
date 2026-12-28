/** Fix List 2 (10 Dec 2026): types for the new features and the company follow-up list. */
import type { PersonRef } from "@/types/career";

export interface CompanyOverview {
  id: string;
  account_name: string;
  email: string;
  status: string;
  created_at: string;
  company_name: string | null;
  contact_name: string | null;
  contact_email: string | null;
  whatsapp: string | null;
  phone: string | null;
  percent: number;
  missing: string[];
  state: "incomplete" | "complete" | "verified";
  submitted_at: string | null;
  last_contacted_at: string | null;
  follow_up_note: string | null;
}

export interface ScamSign {
  level: "high" | "medium" | "low";
  title: string;
  detail: string;
}
export interface ScamResult {
  verdict: "risky" | "careful" | "clean";
  headline: string;
  signs: ScamSign[];
  advice: string[];
  disclaimer: string;
}

export interface CvTip {
  level: "fix" | "improve" | "good";
  area: string;
  text: string;
}
export interface CvReview {
  source: "profile" | "file";
  score: number;
  words: number;
  tips: CvTip[];
  profile_missing: string[];
}

export type InterviewResult = "offer" | "no_offer" | "waiting" | "declined";
export interface InterviewStory {
  id: string;
  company_name: string;
  company_id: string | null;
  company_slug: string | null;
  role: string;
  city: string | null;
  rounds: number;
  questions: string;
  experience: string;
  duration: string | null;
  difficulty: "easy" | "medium" | "hard";
  result: InterviewResult;
  interview_month: string | null;
  anonymous: boolean;
  author: PersonRef | null;
  status: "pending" | "published" | "rejected";
  reject_reason: string | null;
  created_at: string;
  is_mine: boolean;
}
export interface InterviewPayload {
  company_name: string;
  company_id?: string | null;
  role: string;
  city?: string | null;
  rounds: number;
  questions: string;
  experience: string;
  duration?: string | null;
  difficulty: "easy" | "medium" | "hard";
  result: InterviewResult;
  interview_month?: string | null;
  anonymous: boolean;
  agree: true;
}

export interface InternshipCert {
  id: string;
  code: string;
  company_name: string;
  intern_name: string;
  intern_id: string | null;
  role: string;
  start_date: string;
  end_date: string;
  note: string | null;
  signed_by: string;
  created_at: string;
  revoked_at: string | null;
}
export interface InternshipCertPayload {
  intern_name: string;
  intern_email?: string | null;
  application_id?: string | null;
  role: string;
  start_date: string;
  end_date: string;
  note?: string | null;
  signed_by: string;
}

export interface UniversityRow {
  rank: number;
  university: string;
  members: number;
  profiles_completed: number;
  tests_passed: number;
  projects: number;
  events_attended: number;
  score: number;
}

export interface Streak {
  current: number;
  best: number;
  today_done: boolean;
  active_days_30: number;
  points_total: number;
  last_7: boolean[];
  badges: { key: string; label: string; days: number; earned: boolean }[];
  how: string[];
}

export interface EventPin {
  slug: string;
  title: string;
  kind: string;
  city: string;
  starts_at: string;
  field: string | null;
  organizer: string | null;
  is_ours: boolean;
  external_url: string | null;
}
