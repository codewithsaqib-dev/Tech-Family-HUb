import type {
  AccountStatus,
  ExperienceLevel,
  FieldKey,
  LookingFor,
  OpportunityStatus,
  AdminPermission,
  OpportunityType,
  ReportReason,
  Role,
  SignupRole,
  WorkMode,
} from "@/types";

export const SITE = {
  name: "Tech Family Hub",
  tagline: "Pakistan's Tech Family",
  description:
    "One community for students, developers, designers, AI engineers, IT professionals, freelancers and software houses. Learn, connect, collaborate and grow together.",
  url: "https://techfamilyhub.com",
  email: "team@techfamilyhub.com",
  location: "Mingora, Swat, Pakistan",
  whatsappNumber: "0300 0184193",
  /** Fix List 2 #12: same number for WhatsApp and calls. */
  phoneTel: "tel:+923000184193",
  address: "Mingora, Swat, Khyber Pakhtunkhwa, Pakistan",
  /** Fix List 2 #14: "Partner with us" opens the contact form with this subject. */
  partnerHref: "/contact?subject=partnership",
  /** Opens a WhatsApp chat with the official number (international format, no +, spaces or leading 0). */
  whatsappChat: "https://wa.me/923000184193",
  foundedYear: 2026,
  privacyUpdated: "[DATE]",
  termsUpdated: "8 December 2026",
  /** Minimum age to create an account (Terms #30, #53). */
  minimumAge: 16,
} as const;

/** Official accounts (tracking parameters removed). */
export const SOCIAL_LINKS = {
  facebook: "https://www.facebook.com/share/19o9H4Yumq/",
  facebookGroup: "https://www.facebook.com/share/g/1erd9cPvbB/",
  linkedin: "https://www.linkedin.com/company/tech-family-hub/",
  instagram: "https://www.instagram.com/techfamilyhub/",
  x: "https://x.com/techfamilyhub",
  whatsapp: "https://whatsapp.com/channel/0029Vb7BBapKmCPY1CJgd70B",
  github: "https://github.com/techfamilyhub",
} as const;

/** Invite link: shown only to signed-in members (dashboard), never on public pages, to keep spam out. */
export const WHATSAPP_COMMUNITY_INVITE =
  "https://chat.whatsapp.com/FthY1MfbZ7qJoMqj6WUEqt";

/** Fix List 2 #7: the top bar keeps the five most used pages; the rest open from "More". */
export const NAV_LINKS = [
  { href: "/opportunities", label: "Opportunities" },
  { href: "/community", label: "Community" },
  { href: "/learn", label: "Learn" },
  { href: "/events", label: "Events" },
  { href: "/for-companies", label: "For Companies" },
] as const;

export const NAV_MORE_LINKS = [
  { href: "/companies", label: "Companies" },
  { href: "/people", label: "Members" },
  { href: "/freelance", label: "Freelance" },
  { href: "/tests", label: "Skill tests" },
  { href: "/interviews", label: "Interview experiences" },
  { href: "/scam-check", label: "Job scam checker" },
  { href: "/universities", label: "University leaderboard" },
  { href: "/events/map", label: "Events map" },
  { href: "/partners", label: "Partners" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/support", label: "Support us" },
] as const;

/** Fix List 2 #13: footer links in groups that open with an arrow on phones. */
export const FOOTER_GROUPS: ReadonlyArray<{ key: string; label: string; links: ReadonlyArray<{ href: string; label: string }> }> = [
  {
    key: "explore",
    label: "Explore",
    links: [
      { href: "/opportunities", label: "Opportunities" },
      { href: "/companies", label: "Companies" },
      { href: "/freelance", label: "Freelance" },
      { href: "/people", label: "Members" },
      { href: "/for-companies", label: "For Companies" },
      { href: "/scam-check", label: "Job scam checker" },
    ],
  },
  {
    key: "grow",
    label: "Learn & grow",
    links: [
      { href: "/learn", label: "Learn" },
      { href: "/tests", label: "Skill tests" },
      { href: "/events", label: "Events" },
      { href: "/events/map", label: "Events map" },
      { href: "/community", label: "Community" },
      { href: "/interviews", label: "Interview experiences" },
      { href: "/universities", label: "University leaderboard" },
    ],
  },
  {
    key: "about",
    label: "About",
    links: [
      { href: "/about", label: "About" },
      { href: "/about#team", label: "Team" },
      { href: "/partners", label: "Partners" },
      { href: "/contact", label: "Contact" },
      { href: "/support", label: "Support us" },
    ],
  },
  {
    key: "rules",
    label: "Community guidelines",
    links: [
      { href: "/guidelines", label: "Community guidelines" },
      { href: "/terms", label: "Terms & Conditions" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/stay-safe", label: "Stay safe from scams" },
      { href: "/faq", label: "FAQ" },
    ],
  },
];

/** Every footer link in one flat list (sitemap and older code). */
export const FOOTER_LINKS = FOOTER_GROUPS.flatMap((g) => g.links);

export const FOOTER_SOCIALS = [
  { href: SOCIAL_LINKS.facebook, label: "Facebook", icon: "facebook" },
  { href: SOCIAL_LINKS.linkedin, label: "LinkedIn", icon: "linkedin" },
  { href: SOCIAL_LINKS.instagram, label: "Instagram", icon: "instagram" },
  { href: SOCIAL_LINKS.whatsapp, label: "WhatsApp", icon: "whatsapp" },
  { href: SOCIAL_LINKS.x, label: "X", icon: "x" },
  { href: SOCIAL_LINKS.github, label: "GitHub", icon: "github" },
] as const;

/** The 14 fields used by forms, filters and the API (order = design order). */
export const FIELDS: ReadonlyArray<{ value: FieldKey; label: string }> = [
  { value: "software_engineering", label: "Software Engineering" },
  { value: "computer_science", label: "Computer Science" },
  { value: "it", label: "IT" },
  { value: "ai", label: "AI" },
  { value: "data_science", label: "Data Science" },
  { value: "prompt_engineering", label: "Prompt Engineering" },
  { value: "deep_learning", label: "Deep Learning" },
  { value: "cloud_devops", label: "Cloud & DevOps" },
  { value: "networking", label: "Networking" },
  { value: "cybersecurity", label: "Cybersecurity" },
  { value: "robotics_iot", label: "Robotics & IoT" },
  { value: "uiux_design", label: "UI/UX & Design" },
  { value: "web_mobile", label: "Web & Mobile Development" },
  { value: "it_support", label: "Computer Operator & IT Support" },
];

export const FIELD_KEYS = FIELDS.map((f) => f.value) as [
  FieldKey,
  ...FieldKey[],
];

export const FIELD_LABEL: Record<FieldKey, string> = Object.fromEntries(
  FIELDS.map((f) => [f.value, f.label]),
) as Record<FieldKey, string>;

export const SIGNUP_ROLES: ReadonlyArray<{ value: SignupRole; label: string }> =
  [
    { value: "student", label: "Student" },
    { value: "professional", label: "Professional" },
    { value: "freelancer", label: "Freelancer" },
    { value: "company", label: "Company / Software House" },
    { value: "client", label: "Client / Business" },
  ];

export const SIGNUP_ROLE_KEYS = SIGNUP_ROLES.map((r) => r.value) as [
  SignupRole,
  ...SignupRole[],
];

export const ROLE_LABEL: Record<Role, string> = {
  student: "Student",
  professional: "Professional",
  freelancer: "Freelancer",
  company: "Company",
  client: "Client",
  admin: "Admin",
};

export const STATUS_LABEL: Record<AccountStatus, string> = {
  active: "Active",
  pending_verification: "Pending verification",
  rejected: "Rejected",
  suspended: "Suspended",
};

export const EXPERIENCE_LEVELS: ReadonlyArray<{
  value: ExperienceLevel;
  label: string;
}> = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "expert", label: "Expert" },
];

export const LOOKING_FOR: ReadonlyArray<{ value: LookingFor; label: string }> =
  [
    { value: "job", label: "Job" },
    { value: "internship", label: "Internship" },
    { value: "learning", label: "Learning" },
    { value: "collaboration", label: "Collaboration" },
    { value: "clients", label: "Clients" },
    { value: "mentoring", label: "Mentoring others" },
    { value: "hiring", label: "Hiring" },
  ];

export const OPPORTUNITY_TYPES: ReadonlyArray<{
  value: OpportunityType;
  label: string;
}> = [
  { value: "job", label: "Job" },
  { value: "internship", label: "Internship" },
  { value: "freelance", label: "Freelance" },
  { value: "collaboration", label: "Collaboration" },
  { value: "scholarship", label: "Scholarship" },
  { value: "competition", label: "Competition" },
  { value: "fellowship", label: "Fellowship" },
  { value: "open_source", label: "Open source" },
  { value: "hiring_drive", label: "Campus hiring drive" },
];

export const OPPORTUNITY_TYPE_LABEL: Record<OpportunityType, string> = {
  job: "Job",
  internship: "Internship",
  freelance: "Freelance",
  collaboration: "Collaboration",
  scholarship: "Scholarship",
  competition: "Competition",
  fellowship: "Fellowship",
  open_source: "Open source",
  hiring_drive: "Campus hiring drive",
};

export const JOB_WORK_MODES: ReadonlyArray<{ value: string; label: string }> = [
  { value: "onsite", label: "On-site" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid (both)" },
];
export const JOB_WORK_MODE_LABEL: Record<string, string> = {
  onsite: "On-site",
  remote: "Remote",
  hybrid: "Hybrid",
};
/** Fix List 2 #15: the level a company wants for one job. */
export const JOB_LEVELS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "intern", label: "Intern" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "expert", label: "Expert" },
];
export const JOB_LEVEL_LABEL: Record<string, string> = Object.fromEntries(JOB_LEVELS.map((l) => [l.value, l.label]));

export const HIRING_PROCESSES: ReadonlyArray<{ value: string; label: string }> = [
  { value: "none", label: "None: apply directly" },
  { value: "test", label: "Test only" },
  { value: "interview", label: "Interview only" },
  { value: "test_and_interview", label: "Test, then interview" },
];

export const OPPORTUNITY_STATUS_LABEL: Record<OpportunityStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
  closed: "Closed",
};

export const WORK_MODES: ReadonlyArray<{ value: WorkMode; label: string }> = [
  { value: "all", label: "All work modes" },
  { value: "onsite", label: "On-site" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "abroad", label: "Remote, company abroad" },
];

/** Roles that land on the member dashboard. */
export const MEMBER_ROLES: ReadonlyArray<Role> = [
  "student",
  "professional",
  "freelancer",
];
/** Roles that can post opportunities. */
export const POSTER_ROLES: ReadonlyArray<Role> = ["company", "client"];

export const PAGE_SIZE = 9;

export const ADMIN_PERMISSIONS: ReadonlyArray<{
  value: AdminPermission;
  label: string;
  hint: string;
}> = [
  {
    value: "opportunities",
    label: "Opportunities",
    hint: "Review, approve and reject posts",
  },
  { value: "companies", label: "Companies", hint: "Verify company accounts" },
  {
    value: "members",
    label: "Members",
    hint: "See members, suspend and reactivate",
  },
  {
    value: "export",
    label: "CSV export",
    hint: "Download members' personal data",
  },
  { value: "reports", label: "Reports", hint: "Handle reported posts" },
  {
    value: "messages",
    label: "Messages",
    hint: "Read and answer contact messages",
  },
  {
    value: "announcements",
    label: "Announcement bar",
    hint: "Write the site-wide message",
  },
  {
    value: "community",
    label: "Community",
    hint: "Skill tests, Q&A, showcase, groups, mentors, ambassadors",
  },
  {
    value: "content",
    label: "Content",
    hint: "Events, blog, resources, roadmaps, partners, site texts",
  },
];

export const REPORT_REASONS: ReadonlyArray<{
  value: ReportReason;
  label: string;
}> = [
  { value: "fake_job", label: "Fake job or company" },
  { value: "asked_money", label: "Asked for money / fees" },
  { value: "wrong_info", label: "Wrong or misleading information" },
  { value: "other", label: "Something else" },
];

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  fake_job: "Fake job or company",
  asked_money: "Asked for money / fees",
  wrong_info: "Wrong or misleading information",
  other: "Something else",
};

/**
 * Readable cookie holding only the user's role. It is a routing hint for middleware
 * and tells the app whether to call /auth/me; it grants no access (tokens are httpOnly).
 */
export const SESSION_COOKIE = "thf_session";

/** Founding team. A member without a photo shows their initials; add photos under /public/team. */
export const TEAM: ReadonlyArray<{
  name: string;
  role: string;
  photo: string | null;
  linkedin: string;
}> = [
  {
    name: "Saqib Ullah Khan",
    role: "Founder & CEO",
    photo: "/team/saqib-ullah-khan.jpg",
    linkedin: "https://www.linkedin.com/in/saqib-ullah-khan-b639223ba/",
  },
  {
    name: "Kamran Khan",
    role: "Chief Technology Officer",
    photo: "/team/kamran-khan.jpg",
    linkedin: "https://www.linkedin.com/in/kamran-khan-16654abc/",
  },
  {
    name: "Sudais Khan",
    role: "Chief Operating Officer",
    photo: "/team/sudais-khan.jpg",
    linkedin: "https://www.linkedin.com/in/sudais-khan-dev/",
  },
  {
    name: "Sameer Khan",
    role: "Chief Creative Officer",
    photo: "/team/sameer-khan.jpg",
    linkedin: "https://www.linkedin.com/in/sameer-khan-2a5788403/",
  },
];
