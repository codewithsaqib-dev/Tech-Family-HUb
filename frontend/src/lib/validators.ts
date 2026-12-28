import { z } from "zod";
import { FIELD_KEYS, SIGNUP_ROLE_KEYS } from "@/lib/constants";
import type {
  ContactPayload,
  OpportunityCreatePayload,
  ProfileUpdatePayload,
  RegisterPayload,
} from "@/types";

/* ---------- Shared pieces ---------- */

const PK_MOBILE = /^(?:\+92|0092|0)3\d{2}[\s-]?\d{7}$/;
const PHONE = /^\+?[\d\s-]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const name = z
  .string()
  .trim()
  .min(2, "Please enter at least 2 characters")
  .max(100, "Too long");
const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .email("Enter a valid email")
  .max(254);

const httpUrl = z
  .string()
  .trim()
  .max(300, "Link is too long")
  .url("Enter a full link starting with https://")
  .refine(
    (v) => /^https?:\/\//i.test(v),
    "Link must start with http:// or https://",
  );

const optionalUrl = z.union([z.literal(""), httpUrl]);

const optionalPkMobile = z
  .string()
  .trim()
  .refine((v) => v === "" || PK_MOBILE.test(v), "Use the format 03XX XXXXXXX");

/** Honeypot: real people never see or fill this field. */
const honeypot = z.string().max(0).optional();

const levelEnum = z.enum(["beginner", "intermediate", "expert"], {
  errorMap: () => ({ message: "Choose your experience level" }),
});
/** Fix List 2 #15: only members choose a level (companies and clients set a level on each job instead). */
const optionalLevel = z.union([z.literal(""), levelEnum]);
const requiredPkMobile = z
  .string()
  .trim()
  .min(1, "WhatsApp number is required")
  .refine((v) => PK_MOBILE.test(v), "Use the format 03XX XXXXXXX");
const requiredPhone = z
  .string()
  .trim()
  .min(1, "Phone number is required")
  .refine((v) => PHONE.test(v), "Enter a valid phone number");
const MEMBER_SIGNUP = ["student", "professional", "freelancer"];

const lookingForEnum = z.enum([
  "job",
  "internship",
  "learning",
  "collaboration",
  "clients",
  "mentoring",
  "hiring",
]);

const profileShape = {
  whatsapp: optionalPkMobile,
  city: z.string().trim().min(2, "City is required").max(80),
  institution: z.string().trim().max(120),
  fields: z.array(z.enum(FIELD_KEYS)).min(1, "Choose at least one field"),
  level: levelEnum,
  linkedin_url: optionalUrl,
  github_url: optionalUrl,
  portfolio_url: optionalUrl,
  other_url: optionalUrl,
  looking_for: z.array(lookingForEnum).min(1, "Choose at least one option"),
};

type LinkValues = {
  linkedin_url: string;
  github_url: string;
  portfolio_url: string;
  other_url: string;
};

function hasOneLink(v: LinkValues): boolean {
  return [v.linkedin_url, v.github_url, v.portfolio_url, v.other_url].some(
    (l) => l.trim() !== "",
  );
}

const oneLinkIssue = {
  message: "Add at least one link: LinkedIn, GitHub, Portfolio or Other",
  path: ["linkedin_url"],
};

const nullIfEmpty = (v: string): string | null =>
  v.trim() === "" ? null : v.trim();

/* ---------- Auth ---------- */

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128, "Too long")
  .refine(
    (v) => /[A-Za-z]/.test(v) && /\d/.test(v),
    "Use letters and at least one number",
  );

export const registerSchema = z
  .object({
    full_name: name,
    email,
    password: passwordSchema,
    confirm_password: z.string(),
    role: z.enum(SIGNUP_ROLE_KEYS, {
      errorMap: () => ({ message: "Choose what describes you" }),
    }),
    ...profileShape,
    // Fix List 2 #15: WhatsApp and a separate phone number, both required in every sign-up form.
    whatsapp: requiredPkMobile,
    phone: requiredPhone,
    level: optionalLevel,
    looking_for: z.array(lookingForEnum),
    agree: z
      .boolean()
      .refine(
        (v) => v,
        "You must agree to the terms, rules and privacy policy",
      ),
    website: honeypot,
  })
  .refine((v) => v.password === v.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  })
  .refine((v) => !MEMBER_SIGNUP.includes(v.role) || v.level !== "", {
    message: "Choose your experience level",
    path: ["level"],
  })
  .refine((v) => v.role === "company" || v.looking_for.length > 0, {
    message: "Choose at least one option",
    path: ["looking_for"],
  })
  .refine(hasOneLink, oneLinkIssue)
  // Companies and businesses must give their name (#26: the field changes with the role).
  .refine(
    (v) =>
      !(v.role === "company" || v.role === "client") ||
      v.institution.trim().length >= 2,
    {
      message: "Enter your company or business name",
      path: ["institution"],
    },
  );

export type RegisterValues = z.infer<typeof registerSchema>;

export function toRegisterPayload(v: RegisterValues): RegisterPayload {
  return {
    full_name: v.full_name,
    email: v.email,
    password: v.password,
    role: v.role,
    website: v.website ?? "",
    profile: {
      whatsapp: nullIfEmpty(v.whatsapp),
      phone: nullIfEmpty(v.phone),
      city: v.city,
      institution: nullIfEmpty(v.institution),
      fields: v.fields,
      level: MEMBER_SIGNUP.includes(v.role) && v.level ? v.level : null,
      linkedin_url: nullIfEmpty(v.linkedin_url),
      github_url: nullIfEmpty(v.github_url),
      portfolio_url: nullIfEmpty(v.portfolio_url),
      other_url: nullIfEmpty(v.other_url),
      looking_for: v.role === "company" ? ["hiring"] : v.looking_for,
    },
  };
}

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required").max(128),
});

export type LoginValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email,
  website: honeypot,
});

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

/* ---------- Profile ---------- */

export const profileSchema = z
  .object({
    full_name: name,
    ...profileShape,
    phone: z.string().trim().refine((v) => v === "" || PHONE.test(v), "Enter a valid phone number"),
    level: optionalLevel,
    looking_for: z.array(lookingForEnum),
  })
  .refine(hasOneLink, oneLinkIssue);

export type ProfileValues = z.infer<typeof profileSchema>;

export function toProfilePayload(v: ProfileValues): ProfileUpdatePayload {
  return {
    full_name: v.full_name,
    profile: {
      whatsapp: nullIfEmpty(v.whatsapp),
      phone: nullIfEmpty(v.phone),
      city: v.city,
      institution: nullIfEmpty(v.institution),
      fields: v.fields,
      level: v.level || null,
      linkedin_url: nullIfEmpty(v.linkedin_url),
      github_url: nullIfEmpty(v.github_url),
      portfolio_url: nullIfEmpty(v.portfolio_url),
      other_url: nullIfEmpty(v.other_url),
      looking_for: v.looking_for,
    },
  };
}

/* ---------- Contact ---------- */

export const contactSchema = z.object({
  name,
  email,
  subject: z.string().trim().min(3, "Please add a subject").max(150),
  message: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters")
    .max(5000),
  website: honeypot,
});

export type ContactValues = z.infer<typeof contactSchema>;

export function toContactPayload(v: ContactValues): ContactPayload {
  return { ...v, website: v.website ?? "" };
}

/* ---------- Opportunity ---------- */

function todayIso(): string {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export const opportunitySchema = z.object({
  company_name: z.string().trim().min(2, "Company name is required").max(120),
  contact_person: name,
  contact_email: email,
  contact_phone: z
    .string()
    .trim()
    .refine((v) => v === "" || PHONE.test(v), "Enter a valid phone number"),
  title: z.string().trim().min(3, "Opportunity title is required").max(120),
  type: z.enum(["job", "internship", "freelance", "collaboration", "scholarship", "competition", "fellowship", "open_source", "hiring_drive"], {
    errorMap: () => ({ message: "Choose a type" }),
  }),
  field: z.enum(FIELD_KEYS, {
    errorMap: () => ({ message: "Choose a field" }),
  }),
  location: z.string().trim().min(2, "Location is required").max(100),
  apply_link: z
    .string()
    .trim()
    .min(1, "Apply link or email is required")
    .max(300)
    .refine(
      (v) => EMAIL_RE.test(v) || /^https?:\/\/[^\s]+\.[^\s]+/i.test(v),
      "Enter a link starting with https:// or an email address",
    ),
  deadline: z
    .string()
    .refine(
      (v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v),
      "Pick a valid date",
    )
    .refine(
      (v) => v === "" || v >= todayIso(),
      "Deadline cannot be in the past",
    ),
  description: z
    .string()
    .trim()
    .min(20, "Please write at least 20 characters")
    .max(5000),
  website: honeypot,
  work_mode: z.enum(["onsite", "remote", "hybrid"]),
  salary_min: z.string().trim().refine((v) => v === "" || /^\d{1,8}$/.test(v), "Numbers only"),
  salary_max: z.string().trim().refine((v) => v === "" || /^\d{1,8}$/.test(v), "Numbers only"),
  salary_negotiable: z.boolean(),
  hiring_process: z.enum(["none", "test", "interview", "test_and_interview"]),
  interview_mode: z.string(),
  test_id: z.string(),
  is_abroad: z.boolean(),
  /** Fix List 2 #15: Intern, Beginner, Intermediate or Expert (empty = any level). */
  level: z.union([z.literal(""), z.enum(["intern", "beginner", "intermediate", "expert"])]),
  confirm_duplicate: z.boolean(),
});

export const opportunityFormSchema = opportunitySchema.superRefine((v, ctx) => {
  if (v.salary_min && v.salary_max && Number(v.salary_min) > Number(v.salary_max))
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["salary_max"], message: "Must be more than the lowest salary" });
  if ((v.hiring_process === "test" || v.hiring_process === "test_and_interview") && !v.test_id)
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["test_id"], message: "Choose the test applicants must take" });
});

export type OpportunityValues = z.infer<typeof opportunitySchema>;

/** "Lahore or Remote", "Remote", "Remote (Pakistan)" → remote. */
export function isRemoteLocation(location: string): boolean {
  return /\bremote\b/i.test(location);
}

export function toOpportunityPayload(
  v: OpportunityValues,
): OpportunityCreatePayload {
  return {
    company_name: v.company_name,
    contact_person: v.contact_person,
    contact_email: v.contact_email,
    contact_phone: nullIfEmpty(v.contact_phone),
    title: v.title,
    type: v.type,
    field: v.field,
    location: v.location,
    is_remote: isRemoteLocation(v.location),
    apply_link: v.apply_link,
    deadline: v.deadline === "" ? null : v.deadline,
    description: v.description,
    website: v.website ?? "",
    work_mode: v.work_mode,
    salary_min: v.salary_min ? Number(v.salary_min) : null,
    salary_max: v.salary_max ? Number(v.salary_max) : null,
    salary_negotiable: v.salary_negotiable,
    hiring_process: v.hiring_process,
    interview_mode:
      v.hiring_process === "interview" || v.hiring_process === "test_and_interview"
        ? ((v.interview_mode || "online") as "online" | "office")
        : null,
    test_id: v.hiring_process === "test" || v.hiring_process === "test_and_interview" ? v.test_id || null : null,
    is_abroad: v.is_abroad,
    level: v.level || null,
    confirm_duplicate: v.confirm_duplicate,
  };
}

/* ---------- Admin ---------- */

export const rejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Give a short reason (5+ characters)")
    .max(500),
});

export type RejectValues = z.infer<typeof rejectSchema>;

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirm_password: z.string() })
  .refine((v) => v.password === v.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password").max(128),
    new_password: passwordSchema,
    confirm_password: z.string(),
  })
  .refine((v) => v.new_password === v.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password").max(128),
  confirm: z.literal("DELETE", {
    errorMap: () => ({ message: "Type DELETE in capital letters" }),
  }),
});

export type DeleteAccountValues = z.infer<typeof deleteAccountSchema>;

export const reportSchema = z
  .object({
    reason: z.enum(["fake_job", "asked_money", "wrong_info", "other"], {
      errorMap: () => ({ message: "Choose a reason" }),
    }),
    details: z.string().trim().max(1000, "Keep it under 1000 characters"),
  })
  .refine((v) => v.reason !== "other" || v.details.length >= 5, {
    message: "Tell us briefly what is wrong",
    path: ["details"],
  });

export type ReportValues = z.infer<typeof reportSchema>;

export const announcementSchema = z.object({
  message: z
    .string()
    .trim()
    .min(3, "Write at least 3 characters")
    .max(200, "Keep it under 200 characters"),
  link: z
    .string()
    .trim()
    .max(300)
    .refine(
      (v) =>
        v === "" ||
        (v.startsWith("/") && !v.startsWith("//")) ||
        /^https?:\/\/[^\s.]+\.[^\s]+$/.test(v),
      {
        message: "Use a page like /opportunities or a full https:// link",
      },
    ),
  is_active: z.boolean(),
});

export type AnnouncementValues = z.infer<typeof announcementSchema>;
