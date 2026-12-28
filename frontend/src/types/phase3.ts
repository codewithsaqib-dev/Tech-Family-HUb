/* Phase 3 types for companies, applications, tests, community, events, content and freelance. */
import type { PersonRef } from "@/types/career";

export interface TestSummary {
  id: string;
  title: string;
  skill: string;
  level: string;
  creator_label: string;
}

/* ---- #40 company profile ---- */
export interface ContactPerson {
  name: string;
  designation: string;
  email: string;
  phone: string;
  whatsapp: string;
  profile_url: string;
}

export interface CompanyProfile {
  user_id: string;
  slug: string | null;
  company_name: string | null;
  logo_id: string | null;
  about: string | null;
  founded_year: number | null;
  fields: string[];
  services: string[];
  team_size: string | null;
  country: string | null;
  province: string | null;
  city: string | null;
  address: string | null;
  work_mode: string | null;
  website: string | null;
  official_email: string | null;
  office_phone: string | null;
  linkedin_page: string | null;
  registration_type: string | null;
  registration_number: string | null;
  registration_doc_id: string | null;
  contact: Partial<ContactPerson>;
  authorization_letter_id: string | null;
  office_photo_ids: string[];
  show_office_photos: boolean;
  maps_url: string | null;
  socials: { facebook?: string; instagram?: string; github?: string };
  hiring_roles: string[];
  offers_internships: boolean | null;
  culture: { benefits?: string[]; office_life?: string | null; photo_ids?: string[] };
  submitted_at: string | null;
  missing: string[];
  /** Fix List 2 #18: "Your profile is 40% complete". */
  percent: number;
  is_complete: boolean;
  is_verified: boolean;
  is_owner: boolean;
  followers: number;
}

export interface AdminCompany extends CompanyProfile {
  account_email: string;
  account_name: string;
  account_status: string;
  verification: Record<string, unknown> & { watchlist_hits?: string[] };
  checklist_complete: boolean;
}

export interface CompanyCard {
  user_id: string;
  slug: string;
  company_name: string;
  logo_id: string | null;
  city: string | null;
  work_mode: string | null;
  fields: string[];
  team_size: string | null;
  offers_internships: boolean | null;
  open_jobs: number;
}

export interface CompanyPublic extends CompanyCard {
  about: string | null;
  founded_year: number | null;
  services: string[];
  country: string | null;
  website: string | null;
  linkedin_page: string | null;
  socials: { facebook?: string; instagram?: string; github?: string };
  hiring_roles: string[];
  office_photo_ids: string[];
  maps_url: string | null;
  culture: { benefits?: string[]; office_life?: string | null; photo_ids?: string[] };
  followers: number;
  is_following: boolean;
  is_owner: boolean;
  reviews: { count?: number; average?: number };
}

export interface Recruiter {
  id: string;
  full_name: string;
  email: string;
  status: string;
  last_login_at: string | null;
  created_at: string;
  /** Fix List 2 #17: the role name the company typed, and what this person may do. */
  staff_role_id?: string | null;
  role_title?: string | null;
  extra_permissions?: string[];
  permissions?: string[];
}

export interface WatchlistEntry {
  id: string;
  kind: string;
  value: string;
  note: string | null;
  created_at: string;
}

/* ---- #65 applications ---- */
export interface Interview {
  at: string;
  mode: "online" | "office";
  place_or_link: string;
  note?: string | null;
}

export interface MyApplication {
  id: string;
  opportunity_id: string;
  title: string;
  company_name: string;
  opportunity_status: string;
  apply_link: string;
  status: string;
  test_score: number | null;
  interview: Interview | null;
  created_at: string;
  updated_at: string;
}

export interface Applicant {
  id: string;
  person: PersonRef;
  headline: string | null;
  city: string | null;
  skills: string[];
  message: string | null;
  cv_id: string | null;
  status: string;
  test_score: number | null;
  interview: Interview | null;
  created_at: string;
  shortlisted: boolean;
  notes: number;
}

export interface CandidateNote {
  id: string;
  body: string;
  author_name: string | null;
  created_at: string;
}

export interface ShortlistItem {
  person: PersonRef;
  headline: string | null;
  city: string | null;
  skills: string[];
  created_at: string;
}

export interface SavedSearch {
  id: string;
  name: string;
  query: Record<string, string | boolean>;
  notify: boolean;
  created_at: string;
}

export interface CityCount {
  city: string;
  jobs: number;
}

/* ---- #43 skill tests ---- */
export interface TestQuestion {
  q: string;
  options: string[];
  answer: number;
  explanation?: string | null;
}
export interface TestFull extends TestSummary {
  creator_kind: string;
  time_limit_min: number;
  pass_mark: number;
  question_count: number;
  description: string | null;
}
export interface TestDetail extends TestFull {
  my_best: number | null;
  passed: boolean;
  retake_after: string | null;
  open_attempt_id: string | null;
}
export interface OwnTest extends TestFull {
  status: "pending" | "approved" | "rejected";
  reject_reason: string | null;
  questions: TestQuestion[];
  created_at: string;
  attempts: number;
  pass_rate: number | null;
}
export interface Attempt {
  id: string;
  test_id: string;
  title: string;
  deadline_at: string;
  questions: Array<{ index: number; q: string; options: string[] }>;
}
export interface TestResult {
  attempt_id: string;
  test_id: string;
  title: string;
  skill: string;
  score: number;
  passed: boolean;
  correct: number;
  total: number;
  pass_mark: number;
  late: boolean;
  submitted_at: string;
}
export interface TestPayload {
  title: string;
  skill: string;
  level: string;
  description: string | null;
  time_limit_min: number;
  pass_mark: number;
  questions: TestQuestion[];
}

/* ---- community ---- */
export type PostKind = "question" | "discussion" | "showcase" | "teamup" | "review" | "story" | "feedback";
export interface PostItem {
  id: string;
  kind: PostKind;
  title: string;
  body: string;
  field: string | null;
  tags: string[];
  link_url: string | null;
  image_id: string | null;
  group_id: string | null;
  extra: { tech_stack?: string[]; skills_needed?: string[]; open?: boolean; company_id?: string; rating?: number; role?: string };
  status: string;
  accepted_comment_id: string | null;
  score: number;
  comment_count: number;
  created_at: string;
  author: PersonRef;
  my_vote: boolean;
  company_name: string | null;
  my_request: string | null;
}
export interface CommentItem {
  id: string;
  body: string;
  score: number;
  created_at: string;
  author: PersonRef;
  my_vote: boolean;
  accepted: boolean;
}
export interface PostFull extends PostItem {
  comments: CommentItem[];
  requests: Array<{ id: string; person: PersonRef; message: string | null; status: string }>;
}
export interface GroupItem {
  id: string;
  kind: "study" | "chapter" | "circle";
  name: string;
  slug: string;
  description: string;
  city: string | null;
  topic: string | null;
  schedule: string | null;
  is_private: boolean;
  requires_approval: boolean;
  status: string;
  members: number;
  lead: PersonRef | null;
  my_status: string | null;
  meet_link: string | null;
  can_manage: boolean;
}
export interface GroupMemberItem {
  person: PersonRef;
  status: string;
  role: string;
  message: string | null;
  created_at: string;
}
export interface PollItem {
  id: string;
  question: string;
  options: string[];
  counts: number[];
  total: number;
  my_vote: number | null;
  closes_at: string | null;
  is_active: boolean;
  created_at: string;
}
export interface Leaderboard {
  month: string;
  rows: Array<{ rank: number; person: PersonRef; points: number }>;
  my_points: number | null;
  my_total: number | null;
}
export interface AmbassadorItem {
  person: PersonRef;
  university: string;
  status: string;
  motivation: string | null;
  referrals: number;
  created_at: string;
}
export interface AmbassadorTaskItem {
  id: string;
  title: string;
  details: string | null;
  due_date: string | null;
  done: boolean;
  done_count: number;
}
export interface AmbassadorDash {
  status: string | null;
  university: string | null;
  invite_code: string;
  joined: number;
  joined_this_month: number;
  university_members: number;
  rank: number | null;
  tasks: AmbassadorTaskItem[];
}
export interface MentorItem {
  person: PersonRef;
  headline: string | null;
  fields: string[];
  experience: string;
  availability: string;
  status: string;
}
export interface MentorshipItem {
  id: string;
  mentor: PersonRef;
  student: PersonRef;
  topic: string;
  message: string;
  proposed_time: string | null;
  status: string;
  response: string | null;
  created_at: string;
}
export interface ContentReportItem {
  id: string;
  target_kind: string;
  target_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  reporter: PersonRef;
  preview: string;
  link: string | null;
}

/* ---- #12 events ---- */
export interface EventItem {
  id: string;
  slug: string;
  title: string;
  kind: "session" | "workshop" | "webinar" | "hackathon" | "meetup";
  description: string;
  starts_at: string;
  ends_at: string;
  location: string;
  city: string | null;
  cover_id: string | null;
  capacity: number | null;
  status: "draft" | "published" | "cancelled";
  recording_url: string | null;
  volunteers_needed: boolean;
  certificates_enabled: boolean;
  gallery_ids: string[];
  results_published: boolean;
  registered: number;
  is_full: boolean;
  online_link: string | null;
  me: { role: string; status: string; checkin_code: string; checked_in_at: string | null; certificate_code: string | null } | null;
  is_judge: boolean;
  /** Fix List 2 #27: events by others shown on the map. */
  organizer?: string | null;
  external_url?: string | null;
  field?: string | null;
}
export interface Registration {
  id: string;
  person: PersonRef;
  email: string;
  role: string;
  status: string;
  checkin_code: string;
  checked_in_at: string | null;
  note: string | null;
  created_at: string;
}
export interface Certificate {
  code: string;
  name: string;
  event_title: string;
  event_kind: string;
  event_date: string;
  role: string;
  issued_at: string;
  /** Fix List 2 #24: internship certificates use the same code and verify page. */
  kind?: "event" | "internship";
  company_name?: string | null;
  company_slug?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  note?: string | null;
  signed_by?: string | null;
  revoked?: boolean;
}
export interface HackTeamItem {
  id: string;
  name: string;
  leader: PersonRef;
  members: PersonRef[];
  join_code: string | null;
  project_title: string | null;
  project_description: string | null;
  repo_url: string | null;
  demo_url: string | null;
  submitted_at: string | null;
  average: number | null;
  rank: number | null;
  my_score: number | null;
}

/* ---- content (#14 #39 #75 #77 #79 #80 #82 #106) ---- */
export type ContentKind = "blog" | "resource" | "project_idea" | "open_source" | "news" | "partner" | "faq";
export interface ContentItem {
  id: string;
  kind: ContentKind;
  slug: string;
  title: string;
  summary: string | null;
  body: string | null;
  url: string | null;
  field: string | null;
  level: string | null;
  tags: string[];
  image_id: string | null;
  extra: Record<string, string | boolean | undefined>;
  status: "draft" | "published";
  sort: number;
  published_at: string | null;
  updated_at: string;
  author_name: string | null;
}
export interface RoadmapStepItem {
  title: string;
  description?: string | null;
  links?: Array<{ label: string; url: string }>;
}
export interface RoadmapItem {
  id: string;
  slug: string;
  title: string;
  field: string | null;
  description: string;
  steps: RoadmapStepItem[];
  status: string;
  sort: number;
  done: number[];
  learners: number;
}
export type SiteSettings = {
  home?: { title?: string; text?: string };
  maintenance?: { on?: boolean; message?: string };
  footer_note?: { text?: string };
  youtube?: { url?: string };
  /** Fix List 2 #14 donation details, typed by an admin. */
  support?: { why?: string; bank?: string; jazzcash?: string; easypaisa?: string; link?: string; note?: string };
};

/* ---- freelance (#95-#100) ---- */
export type ProjectStatus = "pending" | "open" | "rejected" | "in_progress" | "completed" | "closed" | "cancelled";
export interface ProposalItem {
  id: string;
  project_id: string;
  project_title: string | null;
  project_status: ProjectStatus | null;
  freelancer: PersonRef;
  price: number;
  days: number;
  message: string;
  status: "sent" | "shortlisted" | "accepted" | "declined" | "withdrawn";
  created_at: string;
  rating: number | null;
  reviews: number;
}
export interface ClientProjectItem {
  id: string;
  title: string;
  description: string;
  field: string | null;
  skills: string[];
  budget_min: number;
  budget_max: number;
  deadline: string | null;
  remote: boolean;
  city: string | null;
  status: ProjectStatus;
  reject_reason: string | null;
  created_at: string;
  client: PersonRef;
  proposals: number;
  is_owner: boolean;
  my_proposal: ProposalItem | null;
  hired: PersonRef | null;
  reviewed_by_me: boolean;
}
export interface GigItem {
  id: string;
  title: string;
  description: string;
  field: string | null;
  tags: string[];
  price: number;
  delivery_days: number;
  includes: string[];
  image_ids: string[];
  status: "active" | "paused" | "hidden";
  created_at: string;
  freelancer: PersonRef;
  rating: number | null;
  reviews: number;
  orders_done: number;
  availability: AvailabilityStatus | null;
  is_owner: boolean;
}
export interface GigOrderItem {
  id: string;
  gig_id: string;
  gig_title: string;
  client: PersonRef;
  freelancer: PersonRef;
  message: string;
  price: number;
  status: "requested" | "accepted" | "declined" | "completed" | "cancelled";
  created_at: string;
  completed_at: string | null;
  i_am: "client" | "freelancer";
  reviewed_by_me: boolean;
}
export interface FreelanceReviewItem {
  id: string;
  author: PersonRef;
  rating: number;
  text: string | null;
  created_at: string;
  about: string;
}
export type AvailabilityStatus = "available" | "limited" | "busy";
export interface AvailabilityInfo {
  status: AvailabilityStatus;
  hours_per_week: number | null;
  note: string | null;
  busy: Array<{ start: string; end: string; note?: string | null }>;
  updated_at: string | null;
}
export interface FreelanceProfile {
  rating: number | null;
  reviews: number;
  projects_done: number;
  availability: AvailabilityInfo | null;
  gigs: GigItem[];
  recent_reviews: FreelanceReviewItem[];
}
export interface InvoiceLine {
  description: string;
  qty: number;
  rate: number;
}
export interface InvoiceItem {
  id: string;
  number: string;
  client_name: string;
  client_contact: string | null;
  currency: string;
  items: InvoiceLine[];
  discount: number;
  tax_percent: number;
  issue_date: string;
  due_date: string | null;
  notes: string | null;
  payment_details: string | null;
  status: "draft" | "sent" | "paid";
  project_id: string | null;
  subtotal: number;
  tax: number;
  total: number;
  freelancer_name: string;
  freelancer_email: string;
  created_at: string;
}
