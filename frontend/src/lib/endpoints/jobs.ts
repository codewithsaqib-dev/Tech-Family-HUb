import { request } from "@/lib/api";
import type { Opportunity } from "@/types";
import type {
  AdminCompany,
  Applicant,
  CandidateNote,
  CityCount,
  CompanyCard,
  CompanyProfile,
  CompanyPublic,
  Interview,
  MyApplication,
  Recruiter,
  SavedSearch,
  ShortlistItem,
  WatchlistEntry,
} from "@/types/phase3";

const enc = encodeURIComponent;

export const companyApi = {
  mine: () => request<CompanyProfile>("GET", "/company/profile"),
  update: (data: Record<string, unknown>) =>
    request<CompanyProfile>("PATCH", "/company/profile", { body: data }),
  submit: () => request<CompanyProfile>("POST", "/company/profile/submit"),
  recruiters: () => request<Recruiter[]>("GET", "/company/recruiters"),
  addRecruiter: (data: { full_name: string; email: string; password: string }) =>
    request<Recruiter[]>("POST", "/company/recruiters", { body: data }),
  removeRecruiter: (id: string) =>
    request<Recruiter[]>("DELETE", `/company/recruiters/${enc(id)}`),
  list: (q: { q?: string; field?: string; city?: string; internships?: boolean } = {}) =>
    request<CompanyCard[]>("GET", "/companies", { query: { ...q } }),
  page: (slug: string) => request<CompanyPublic>("GET", `/companies/${enc(slug)}`),
  follow: (id: string, on: boolean) =>
    request<{ following: boolean; followers: number }>("POST", `/follow/${enc(id)}`, { query: { on } }),
  following: () =>
    request<Array<{ id: string; name: string; role: string; link: string | null }>>("GET", "/following"),
  shortlist: () => request<ShortlistItem[]>("GET", "/company/shortlist"),
  setShortlist: (candidateId: string, on: boolean) =>
    request<ShortlistItem[]>("POST", `/company/shortlist/${enc(candidateId)}`, { query: { on } }),
  notes: (candidateId: string) => request<CandidateNote[]>("GET", `/company/notes/${enc(candidateId)}`),
  addNote: (candidateId: string, body: string) =>
    request<CandidateNote[]>("POST", `/company/notes/${enc(candidateId)}`, { body: { body } }),
  deleteNote: (id: string) => request<void>("DELETE", `/company/notes/item/${enc(id)}`),
  applicants: (oppId: string) =>
    request<Applicant[]>("GET", `/opportunities/mine/${enc(oppId)}/applicants`),
  setApplicant: (id: string, status: string, interview?: Interview) =>
    request<Applicant[]>("PATCH", `/applicants/${enc(id)}`, { body: { status, interview: interview ?? null } }),
  // admin
  adminGet: (id: string) => request<AdminCompany>("GET", `/admin/companies/${enc(id)}/profile`),
  adminChecklist: (id: string, data: Record<string, unknown>) =>
    request<AdminCompany>("PATCH", `/admin/companies/${enc(id)}/verification`, { body: data }),
  watchlist: () => request<WatchlistEntry[]>("GET", "/admin/watchlist"),
  watchlistAdd: (kind: string, value: string, note?: string) =>
    request<WatchlistEntry[]>("POST", "/admin/watchlist", { body: { kind, value, note: note || null } }),
  watchlistRemove: (id: string) => request<WatchlistEntry[]>("DELETE", `/admin/watchlist/${enc(id)}`),
};

export const jobsApi = {
  featured: () => request<Opportunity[]>("GET", "/opportunities/featured"),
  cities: () => request<CityCount[]>("GET", "/opportunities/cities"),
  forMe: () => request<Opportunity[]>("GET", "/opportunities/for-me"),
  similar: (id: string) => request<Opportunity[]>("GET", `/opportunities/${enc(id)}/similar`),
  apply: (id: string, message: string | null, shareCv: boolean) =>
    request<MyApplication>("POST", `/opportunities/${enc(id)}/apply`, { body: { message, share_cv: shareCv } }),
  applications: () => request<MyApplication[]>("GET", "/applications"),
  withdraw: (id: string) => request<MyApplication[]>("POST", `/applications/${enc(id)}/withdraw`),
  searches: () => request<SavedSearch[]>("GET", "/saved-searches"),
  addSearch: (name: string, query: Record<string, unknown>, notify = true) =>
    request<SavedSearch[]>("POST", "/saved-searches", { body: { name, query, notify } }),
  setSearchNotify: (id: string, notify: boolean) =>
    request<SavedSearch[]>("PATCH", `/saved-searches/${enc(id)}`, { body: { notify } }),
  deleteSearch: (id: string) => request<SavedSearch[]>("DELETE", `/saved-searches/${enc(id)}`),
  pin: (id: string, value: boolean) => request<void>("PATCH", `/admin/opportunities/${enc(id)}/pin`, { body: { value } }),
  shareText: (id: string) => request<{ text: string }>("GET", `/admin/opportunities/${enc(id)}/share-text`),
};
