/* Shared types. They mirror the FastAPI Pydantic schemas (backend/app/schemas). */

export type Role =
  "student" | "professional" | "freelancer" | "company" | "client" | "admin";
export type SignupRole = Exclude<Role, "admin">;
export type AccountStatus =
  "active" | "pending_verification" | "rejected" | "suspended";
export type ExperienceLevel = "beginner" | "intermediate" | "expert";

export type FieldKey =
  | "software_engineering"
  | "computer_science"
  | "it"
  | "ai"
  | "data_science"
  | "prompt_engineering"
  | "deep_learning"
  | "cloud_devops"
  | "networking"
  | "cybersecurity"
  | "robotics_iot"
  | "uiux_design"
  | "web_mobile"
  | "it_support";

export type LookingFor =
  | "job"
  | "internship"
  | "learning"
  | "collaboration"
  | "clients"
  | "mentoring"
  | "hiring";

export type OpportunityType =
  | "job"
  | "internship"
  | "freelance"
  | "collaboration"
  | "scholarship"
  | "competition"
  | "fellowship"
  | "open_source"
  | "hiring_drive";
/** Fix List 2 #15: the level of one job. */
export type JobLevel = "intern" | "beginner" | "intermediate" | "expert";
export type JobWorkMode = "onsite" | "remote" | "hybrid";
export type HiringProcess = "none" | "test" | "interview" | "test_and_interview";
export type OpportunityStatus =
  "pending" | "approved" | "rejected" | "expired" | "closed";
export type WorkMode = "all" | "remote" | "onsite" | "hybrid" | "abroad";

export interface Profile {
  whatsapp: string | null;
  /** Fix List 2 #15: phone number, separate from WhatsApp. */
  phone?: string | null;
  city: string;
  institution: string | null;
  fields: FieldKey[];
  /** Members only (companies and clients have none: each job has its own level). */
  level: ExperienceLevel | null;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  other_url: string | null;
  looking_for: LookingFor[];
  username?: string | null;
  verified_at?: string | null;
  spotlight_at?: string | null;
  avatar_id?: string | null;
}

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  created_at: string;
  profile: Profile | null;
  /** #9: admin accounts only. */
  is_super_admin?: boolean;
  /** Fix List 2 #2/#17: effective permissions ("area.action") of an admin-team or company-team member. */
  admin_permissions?: string[];
  /** The role name shown next to a team member (Manager, Recruiter, HR...). */
  role_title?: string | null;
  company_owner_id?: string | null;
  /** #41 account made with Google/LinkedIn and no own password yet. */
  oauth_only?: boolean;
  /** #48 two-factor login. */
  two_factor_enabled?: boolean;
  two_factor_required?: boolean;
}

/** Fix List 2 #2: an area ("opportunities": may open it) or an exact action ("opportunities.approve"). */
export type AdminPermission = string;

export interface AdminAccount {
  id: string;
  full_name: string;
  email: string;
  status: AccountStatus;
  is_super_admin: boolean;
  /** Effective permissions: the role's plus the extra ones. */
  admin_permissions: string[];
  staff_role_id: string | null;
  role_title: string | null;
  extra_permissions: string[];
  created_at: string;
  last_login_at: string | null;
}

/** Fix List 2 #2/#17: a team member is added with a role name (typed or picked) and optional extras. */
export interface TeamMemberPayload {
  full_name: string;
  email: string;
  password: string;
  role_name: string;
  /** Ticks for a new role name (or changed ticks for an existing one). */
  role_permissions: string[] | null;
  /** Extra permissions for this person only. */
  permissions: string[];
}

export interface TeamMemberUpdatePayload {
  role_name: string;
  role_permissions: string[] | null;
  permissions: string[];
  status: "active" | "suspended";
}

export type AdminCreatePayload = TeamMemberPayload;
export type AdminUpdatePayload = TeamMemberUpdatePayload;

export interface StaffRole {
  id: string;
  name: string;
  permissions: string[];
  members: number;
  created_at: string;
}

export interface PermissionArea {
  area: string;
  label: string;
  actions: { key: string; label: string }[];
}

export interface AdminAction {
  id: string;
  admin_id: string | null;
  admin_name: string;
  action: string;
  target_type: string;
  target_id: string | null;
  summary: string;
  created_at: string;
}

export interface CountItem {
  label: string;
  count: number;
}

export interface Insights {
  joins_by_day: Array<{ day: string; count: number }>;
  top_cities: CountItem[];
  top_fields: CountItem[];
  opportunities_by_type: CountItem[];
  joined_last_30_days: number;
  joined_last_7_days: number;
}

export interface Opportunity {
  id: string;
  title: string;
  company_name: string;
  type: OpportunityType;
  field: FieldKey;
  location: string;
  is_remote: boolean;
  description: string;
  apply_link: string;
  deadline: string | null;
  created_at: string;
  is_saved: boolean;
  /* Phase 3 */
  work_mode: JobWorkMode;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  salary_negotiable: boolean;
  hiring_process: HiringProcess;
  interview_mode: "online" | "office" | null;
  test_id: string | null;
  is_abroad: boolean;
  /** Fix List 2 #15: who the company wants for this job. */
  level?: JobLevel | null;
  pinned_at: string | null;
  company_id: string | null;
  company_slug: string | null;
  company_logo_id: string | null;
  has_applied: boolean;
}

export interface OwnedOpportunity extends Opportunity {
  status: OpportunityStatus;
  reject_reason: string | null;
  contact_person: string;
  contact_email: string;
  contact_phone: string | null;
  updated_at: string;
  /** #15: on the company's own list. */
  apply_clicks?: number;
  saves?: number;
}

export interface UserSummary {
  id: string;
  full_name: string;
  email: string;
  role: Role;
}

export interface AdminOpportunity extends OwnedOpportunity {
  posted_by: UserSummary;
  /** Scam-word warning or "hidden after reports" note. Admin only. */
  flag_reason: string | null;
  open_reports: number;
}

export type ReportReason = "fake_job" | "asked_money" | "wrong_info" | "other";
export type ReportStatus = "open" | "dismissed" | "action_taken";

export interface Report {
  id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  created_at: string;
}

export interface AdminReport extends Report {
  opportunity: OwnedOpportunity;
  reporter: UserSummary;
  poster: UserSummary;
  reports_for_job: number;
}

export interface Announcement {
  id: string;
  message: string;
  link: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type PublicAnnouncement = Pick<Announcement, "id" | "message" | "link">;

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

export interface SavedItem {
  opportunity: Opportunity;
  saved_at: string;
}

export interface ApplicationItem {
  opportunity: Opportunity;
  clicked_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  handled: boolean;
  created_at: string;
}

export interface PublicStats {
  members: number;
  cities: number;
  fields: number;
}

export interface AdminStats {
  members: number;
  members_by_role: Record<Role, number>;
  pending_opportunities: number;
  approved_opportunities: number;
  pending_companies: number;
  messages: number;
  unhandled_messages: number;
  open_reports: number;
}

export interface AuthResponse {
  user: User;
}

/** #48 login answers with the user, or a ticket when the 6-digit code is needed. */
export interface LoginResponse {
  user: User | null;
  ticket: string | null;
}

export interface MessageResponse {
  message: string;
}

/* ---------- Request payloads ---------- */

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  role: SignupRole;
  profile: Profile;
  website?: string;
  /** #45 invite code from /join?ref=... */
  ref?: string | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ForgotPasswordPayload {
  email: string;
  website?: string;
}

export interface ProfileUpdatePayload {
  full_name?: string;
  profile?: Partial<Profile>;
}

export interface OpportunityCreatePayload {
  company_name: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string | null;
  title: string;
  type: OpportunityType;
  field: FieldKey;
  location: string;
  is_remote: boolean;
  apply_link: string;
  deadline: string | null;
  description: string;
  website?: string;
  work_mode: JobWorkMode;
  salary_min: number | null;
  salary_max: number | null;
  salary_negotiable: boolean;
  hiring_process: HiringProcess;
  interview_mode: "online" | "office" | null;
  test_id: string | null;
  is_abroad: boolean;
  level?: JobLevel | null;
  confirm_duplicate?: boolean;
}

export interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string;
}

export interface OpportunityQuery {
  q?: string;
  type?: OpportunityType;
  field?: FieldKey;
  remote?: boolean;
  work_mode?: string;
  abroad?: boolean;
  city?: string;
  company?: string;
  cursor?: string | null;
  limit?: number;
}

export interface AdminUserQuery {
  q?: string;
  role?: Role;
  status?: AccountStatus;
  cursor?: string | null;
  limit?: number;
}

export interface AdminReviewPayload {
  action: "approve" | "reject";
  reason?: string;
}

export interface ReportPayload {
  reason: ReportReason;
  details?: string | null;
}

export interface AdminReportActionPayload {
  action: "dismiss" | "remove_job" | "block_poster";
}

export interface AnnouncementPayload {
  message: string;
  link?: string | null;
  is_active: boolean;
}

export interface ResetPasswordPayload {
  token: string;
  password: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export interface DeleteAccountPayload {
  password: string;
  confirm: "DELETE";
}
export * from "./career";
export * from "./phase3";
