import { request } from "@/lib/api";
import type { AdminOpportunity, OpportunityCreatePayload, OpportunityStatus, PermissionArea, StaffRole } from "@/types";
import type { Recruiter } from "@/types/phase3";
import type {
  CompanyOverview,
  CvReview,
  EventPin,
  InternshipCert,
  InternshipCertPayload,
  InterviewPayload,
  InterviewStory,
  ScamResult,
  Streak,
  UniversityRow,
} from "@/types/fixlist2";

const enc = encodeURIComponent;

/** Fix List 2 #2: the admin team's roles. */
export const adminRolesApi = {
  catalog: () => request<PermissionArea[]>("GET", "/admin/permission-catalog"),
  list: () => request<StaffRole[]>("GET", "/admin/roles"),
  create: (name: string, permissions: string[]) => request<StaffRole[]>("POST", "/admin/roles", { body: { name, permissions } }),
  update: (id: string, name: string, permissions: string[]) =>
    request<StaffRole[]>("PATCH", `/admin/roles/${enc(id)}`, { body: { name, permissions } }),
  remove: (id: string) => request<StaffRole[]>("DELETE", `/admin/roles/${enc(id)}`),
};

/** Fix List 2 #17: a company's own team and roles. */
export const companyTeamApi = {
  catalog: () => request<PermissionArea[]>("GET", "/company/permission-catalog"),
  roles: () => request<StaffRole[]>("GET", "/company/roles"),
  createRole: (name: string, permissions: string[]) =>
    request<StaffRole[]>("POST", "/company/roles", { body: { name, permissions } }),
  updateRole: (id: string, name: string, permissions: string[]) =>
    request<StaffRole[]>("PATCH", `/company/roles/${enc(id)}`, { body: { name, permissions } }),
  removeRole: (id: string) => request<StaffRole[]>("DELETE", `/company/roles/${enc(id)}`),
  members: () => request<Recruiter[]>("GET", "/company/recruiters"),
  add: (data: { full_name: string; email: string; password: string; role_name: string; role_permissions: string[] | null; permissions: string[] }) =>
    request<Recruiter[]>("POST", "/company/recruiters", { body: data }),
  update: (id: string, data: { role_name: string; role_permissions: string[] | null; permissions: string[]; status: "active" | "suspended" }) =>
    request<Recruiter[]>("PATCH", `/company/recruiters/${enc(id)}`, { body: data }),
  remove: (id: string) => request<Recruiter[]>("DELETE", `/company/recruiters/${enc(id)}`),
};

/** Fix List 2 #18 and #2: companies follow-up list; opportunity edit / delete / export. */
export const adminExtraApi = {
  companies: (state?: string) => request<CompanyOverview[]>("GET", "/admin/companies/overview", { query: { state } }),
  followUp: (id: string, data: { note?: string | null; contacted?: boolean }) =>
    request<CompanyOverview[]>("PATCH", `/admin/companies/${enc(id)}/follow-up`, { body: data }),
  editOpportunity: (id: string, data: OpportunityCreatePayload) =>
    request<AdminOpportunity>("PUT", `/admin/opportunities/${enc(id)}`, { body: data }),
  deleteOpportunity: (id: string) => request<void>("DELETE", `/admin/opportunities/${enc(id)}`),
  exportOpportunities: (status?: OpportunityStatus) =>
    request<string>("GET", "/admin/opportunities/export", { query: { status }, responseType: "text" }),
  interviews: (status: "pending" | "published" | "rejected" = "pending") =>
    request<InterviewStory[]>("GET", "/admin/interviews", { query: { status } }),
  moderateInterview: (id: string, action: "publish" | "reject", reason?: string) =>
    request<InterviewStory>("PATCH", `/admin/interviews/${enc(id)}`, { body: { action, reason: reason ?? null } }),
};

/** Fix List 2 #21-#27. */
export const featuresApi = {
  scamCheck: (text: string, link?: string | null) =>
    request<ScamResult>("POST", "/scam-check", { body: { text, link: link || null } }),
  scamReport: (text: string, link?: string | null, note?: string | null) =>
    request<{ message: string }>("POST", "/scam-check/report", { body: { text, link: link || null, note: note || null } }),
  cvReview: (fileId?: string | null) => request<CvReview>("POST", "/career/cv-review", { body: { file_id: fileId ?? null } }),
  interviews: (q: { q?: string; company?: string; result?: string; offset?: number } = {}) =>
    request<InterviewStory[]>("GET", "/interviews", { query: { q: q.q, company: q.company, result: q.result, offset: q.offset } }),
  myInterviews: () => request<InterviewStory[]>("GET", "/interviews/mine"),
  addInterview: (data: InterviewPayload) => request<InterviewStory>("POST", "/interviews", { body: data }),
  deleteInterview: (id: string) => request<void>("DELETE", `/interviews/${enc(id)}`),
  companyCerts: () => request<InternshipCert[]>("GET", "/company/certificates"),
  issueCert: (data: InternshipCertPayload) => request<InternshipCert[]>("POST", "/company/certificates", { body: data }),
  revokeCert: (id: string) => request<InternshipCert[]>("POST", `/company/certificates/${enc(id)}/revoke`),
  myCerts: () => request<InternshipCert[]>("GET", "/career/internship-certificates"),
  universities: () => request<{ min_members: number; rows: UniversityRow[] }>("GET", "/universities/leaderboard"),
  streak: () => request<Streak>("GET", "/streak"),
  eventsMap: (q: { field?: string; city?: string } = {}) =>
    request<EventPin[]>("GET", "/events-map", { query: { field: q.field, city: q.city } }),
};
