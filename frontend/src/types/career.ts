/* #35 Career Profile and related types. Mirror backend/app/schemas/career.py and inbox.py. */
import type { FieldKey, Role } from "@/types";

export type EntryKind = "education" | "certificate" | "experience" | "honor" | "project";
export type WorkStatus = "open_to_work" | "hiring" | "freelance" | "not_looking";
export type JsonRecord = Record<string, unknown>;

export interface UploadInfo {
  id: string;
  kind: string;
  is_public: boolean;
  content_type: string;
  size_bytes: number;
  original_name: string;
  created_at: string;
}

export interface Entry {
  id: string;
  kind: EntryKind;
  data: JsonRecord;
  file_id: string | null;
  sort: number;
}

export interface SkillItem {
  name: string;
  level?: "beginner" | "intermediate" | "expert" | null;
}
export interface LanguageItem {
  name: string;
  level: "basic" | "fluent" | "native";
}
export interface LinkItem {
  label: string;
  url: string;
}
export interface FreelanceInfo {
  services?: string[];
  rate?: string | null;
  available_from?: string | null;
  weekly_hours?: number | null;
  days?: string[];
  note?: string | null;
}
export interface ResumeSettings {
  template?: "modern" | "classic" | "creative";
  color?: "blue" | "teal" | "green" | "orange" | "rose" | "slate";
  font?: "sans" | "serif" | "mono";
  summary?: string | null;
  sections?: string[];
  show_phone?: boolean;
  show_email?: boolean;
  show_address?: boolean;
}

export interface Career {
  user_id: string;
  full_name: string;
  email: string;
  role: Role;
  username: string | null;
  headline: string | null;
  bio: string | null;
  date_of_birth: string | null;
  gender: string | null;
  phone: string | null;
  whatsapp: string | null;
  country: string;
  province: string | null;
  district: string | null;
  city: string;
  address: string | null;
  institution: string | null;
  fields: FieldKey[];
  employment_status: string | null;
  work_status: WorkStatus;
  skills: SkillItem[];
  languages: LanguageItem[];
  extra_links: LinkItem[];
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  other_url: string | null;
  freelance: FreelanceInfo;
  resume_settings: ResumeSettings;
  is_public: boolean;
  show_in_directory: boolean;
  avatar_id: string | null;
  cv_id: string | null;
  verified: boolean;
  entries: Entry[];
  completeness: { percent: number; missing: string[] };
  views_7d: number;
  endorsements: Record<string, number>;
}

export interface CareerBasicsPayload {
  headline: string | null;
  bio: string | null;
  date_of_birth: string;
  gender: string;
  phone: string | null;
  country: string;
  province: string | null;
  district: string | null;
  city: string;
  address: string | null;
  employment_status: string | null;
}

export interface CareerSettingsPayload {
  username?: string | null;
  work_status?: WorkStatus;
  skills?: SkillItem[];
  languages?: LanguageItem[];
  extra_links?: LinkItem[];
  freelance?: FreelanceInfo;
  resume_settings?: ResumeSettings;
  is_public?: boolean;
  show_in_directory?: boolean;
  avatar_id?: string | null;
  cv_id?: string | null;
  clear_avatar?: boolean;
  clear_cv?: boolean;
}

export interface PersonCard {
  username: string;
  full_name: string;
  role: Role;
  headline: string | null;
  city: string;
  institution: string | null;
  fields: FieldKey[];
  work_status: WorkStatus;
  skills: string[];
  avatar_id: string | null;
  verified: boolean;
}

export interface Recommendation {
  id: string;
  author_name: string;
  author_username: string | null;
  relation: string;
  body: string;
  status: "pending" | "approved" | "hidden";
  created_at: string;
}

export interface PublicProfile extends PersonCard {
  user_id: string;
  bio: string | null;
  country: string;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  other_url: string | null;
  extra_links: LinkItem[];
  languages: LanguageItem[];
  skill_levels: SkillItem[];
  freelance: FreelanceInfo | null;
  entries: Entry[];
  endorsements: Record<string, number>;
  my_endorsements: string[];
  recommendations: Recommendation[];
  badges: string[];
  is_me: boolean;
}

export interface PeopleQuery {
  q?: string;
  field?: string;
  city?: string;
  role?: string;
  work_status?: string;
  skill?: string;
  institution?: string;
  cursor?: string | null;
}

export interface UniversityCount {
  name: string;
  members: number;
}

export interface Spotlight {
  person: PersonCard;
  note: string | null;
}

/* ---- #34 notifications, #42 messaging ---- */
export interface AppNotification {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface PersonRef {
  id: string;
  full_name: string;
  role: Role;
  username: string | null;
  avatar_id: string | null;
  verified: boolean;
}

export interface Conversation {
  id: string;
  other: PersonRef;
  last_message: string | null;
  last_message_at: string;
  unread: boolean;
  blocked: boolean;
  blocked_by_me: boolean;
  can_send: boolean;
}

export interface ChatMessage {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface ConversationDetail extends Conversation {
  messages: ChatMessage[];
}

export interface ConversationReport {
  id: string;
  conversation_id: string;
  reporter: PersonRef;
  other: PersonRef;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  messages: ChatMessage[];
}
