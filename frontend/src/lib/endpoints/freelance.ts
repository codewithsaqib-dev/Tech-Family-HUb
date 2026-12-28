import { request } from "@/lib/api";
import type {
  AvailabilityInfo,
  ClientProjectItem,
  FreelanceProfile,
  FreelanceReviewItem,
  GigItem,
  GigOrderItem,
  InvoiceItem,
  ProposalItem,
} from "@/types/phase3";

const enc = encodeURIComponent;
type Body = Record<string, unknown>;

export const freelanceApi = {
  projects: (q: { q?: string; field?: string; mine?: boolean; status?: string } = {}) => request<ClientProjectItem[]>("GET", "/projects", { query: q }),
  project: (id: string) => request<ClientProjectItem>("GET", `/projects/${enc(id)}`),
  createProject: (data: Body) => request<ClientProjectItem>("POST", "/projects", { body: data }),
  updateProject: (id: string, data: Body) => request<ClientProjectItem>("PUT", `/projects/${enc(id)}`, { body: data }),
  projectAction: (id: string, action: "close" | "cancel" | "complete" | "reopen") =>
    request<ClientProjectItem>("POST", `/projects/${enc(id)}/status`, { body: { action } }),
  proposals: (id: string) => request<ProposalItem[]>("GET", `/projects/${enc(id)}/proposals`),
  propose: (id: string, data: Body) => request<ProposalItem>("POST", `/projects/${enc(id)}/proposals`, { body: data }),
  myProposals: () => request<ProposalItem[]>("GET", "/proposals/mine"),
  editProposal: (id: string, data: Body) => request<ProposalItem>("PUT", `/proposals/${enc(id)}`, { body: data }),
  withdraw: (id: string) => request<ProposalItem>("POST", `/proposals/${enc(id)}/withdraw`),
  decide: (id: string, action: "shortlist" | "accept" | "decline") => request<ProposalItem>("POST", `/proposals/${enc(id)}/decision`, { body: { action } }),
  reviewProject: (id: string, approve: boolean, reason?: string) =>
    request<ClientProjectItem>("POST", `/admin/projects/${enc(id)}/review`, { body: { approve, reason: reason || null } }),

  gigs: (q: { q?: string; field?: string; max_price?: number; freelancer?: string } = {}) => request<GigItem[]>("GET", "/gigs", { query: q }),
  myGigs: () => request<GigItem[]>("GET", "/gigs/mine"),
  gig: (id: string) => request<GigItem>("GET", `/gigs/${enc(id)}`),
  createGig: (data: Body) => request<GigItem>("POST", "/gigs", { body: data }),
  updateGig: (id: string, data: Body) => request<GigItem>("PUT", `/gigs/${enc(id)}`, { body: data }),
  hideGig: (id: string, hide: boolean) => request<GigItem>("POST", `/admin/gigs/${enc(id)}/hide`, { body: { hide } }),
  order: (id: string, message: string) => request<GigOrderItem>("POST", `/gigs/${enc(id)}/order`, { body: { message } }),
  orders: () => request<GigOrderItem[]>("GET", "/gig-orders"),
  orderAction: (id: string, action: "accept" | "decline" | "complete" | "cancel") =>
    request<GigOrderItem>("POST", `/gig-orders/${enc(id)}`, { body: { action } }),

  review: (data: { project_id?: string; order_id?: string; rating: number; text?: string }) =>
    request<FreelanceReviewItem>("POST", "/freelance/reviews", { body: data }),
  reviews: (userId: string) => request<FreelanceReviewItem[]>("GET", `/freelance/reviews/${enc(userId)}`),
  profile: (userId: string) => request<FreelanceProfile>("GET", `/freelance/profile/${enc(userId)}`),
  availability: () => request<AvailabilityInfo | null>("GET", "/freelance/availability"),
  setAvailability: (data: Body) => request<AvailabilityInfo>("PUT", "/freelance/availability", { body: data }),

  invoices: () => request<InvoiceItem[]>("GET", "/invoices"),
  invoice: (id: string) => request<InvoiceItem>("GET", `/invoices/${enc(id)}`),
  createInvoice: (data: Body) => request<InvoiceItem>("POST", "/invoices", { body: data }),
  updateInvoice: (id: string, data: Body) => request<InvoiceItem>("PUT", `/invoices/${enc(id)}`, { body: data }),
  deleteInvoice: (id: string) => request<void>("DELETE", `/invoices/${enc(id)}`),
};
