import { request } from "@/lib/api";
import type { Certificate, EventItem, HackTeamItem, Registration } from "@/types/phase3";

const enc = encodeURIComponent;

export const eventsApi = {
  list: (when = "upcoming", kind?: string) => request<EventItem[]>("GET", "/events", { query: { when, kind } }),
  mine: () => request<EventItem[]>("GET", "/events/mine"),
  get: (slug: string) => request<EventItem>("GET", `/events/${enc(slug)}`),
  register: (slug: string, role = "attendee", note?: string) =>
    request<EventItem>("POST", `/events/${enc(slug)}/register`, { body: { role, note: note || null } }),
  cancel: (slug: string) => request<EventItem>("POST", `/events/${enc(slug)}/cancel`),
  certificate: (code: string) => request<Certificate>("GET", `/certificates/${enc(code)}`),
  teams: (slug: string) => request<HackTeamItem[]>("GET", `/events/${enc(slug)}/teams`),
  createTeam: (slug: string, name: string) => request<HackTeamItem[]>("POST", `/events/${enc(slug)}/teams`, { body: { name } }),
  joinTeam: (slug: string, code: string) => request<HackTeamItem[]>("POST", `/events/${enc(slug)}/teams/join`, { body: { code } }),
  submit: (slug: string, data: Record<string, unknown>) => request<HackTeamItem[]>("POST", `/events/${enc(slug)}/submission`, { body: data }),
  score: (teamId: string, score: number, comment?: string) =>
    request<void>("POST", `/teams/${enc(teamId)}/score`, { body: { score, comment: comment || null } }),
  // admin
  create: (data: Record<string, unknown>) => request<EventItem>("POST", "/admin/events", { body: data }),
  update: (id: string, data: Record<string, unknown>) => request<EventItem>("PUT", `/admin/events/${enc(id)}`, { body: data }),
  gallery: (id: string, ids: string[]) => request<EventItem>("PUT", `/admin/events/${enc(id)}/gallery`, { body: { gallery_ids: ids } }),
  registrations: (id: string) => request<Registration[]>("GET", `/admin/events/${enc(id)}/registrations`),
  checkin: (id: string, code: string) =>
    request<{ ok: boolean; name: string; role: string; already: boolean }>("POST", `/admin/events/${enc(id)}/checkin`, { body: { code } }),
  judges: (id: string) => request<string[]>("GET", `/admin/events/${enc(id)}/judges`),
  addJudge: (id: string, email: string) => request<string[]>("POST", `/admin/events/${enc(id)}/judges`, { body: { email } }),
  results: (id: string, on: boolean) => request<EventItem>("POST", `/admin/events/${enc(id)}/results`, { body: { on } }),
};
