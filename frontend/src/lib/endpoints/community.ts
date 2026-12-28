import { request } from "@/lib/api";
import type {
  AmbassadorDash,
  AmbassadorItem,
  AmbassadorTaskItem,
  ContentReportItem,
  GroupItem,
  GroupMemberItem,
  Leaderboard,
  MentorItem,
  MentorshipItem,
  PollItem,
  PostFull,
  PostItem,
  PostKind,
} from "@/types/phase3";

const enc = encodeURIComponent;

export interface PostQuery {
  kind: PostKind;
  q?: string;
  field?: string;
  tag?: string;
  group?: string;
  company?: string;
  sort?: "new" | "top" | "unanswered";
  mine?: boolean;
  offset?: number;
  limit?: number;
}

export const communityApi = {
  posts: (q: PostQuery) => request<PostItem[]>("GET", "/posts", { query: { ...q } }),
  post: (id: string) => request<PostFull>("GET", `/posts/${enc(id)}`),
  create: (data: Record<string, unknown>) => request<PostItem>("POST", "/posts", { body: data }),
  update: (id: string, data: Record<string, unknown>) => request<PostItem>("PUT", `/posts/${enc(id)}`, { body: data }),
  remove: (id: string) => request<void>("DELETE", `/posts/${enc(id)}`),
  comment: (id: string, body: string) => request<PostFull>("POST", `/posts/${enc(id)}/comments`, { body: { body } }),
  removeComment: (id: string) => request<void>("DELETE", `/comments/${enc(id)}`),
  vote: (target: "post" | "comment", id: string, on: boolean) =>
    request<{ score: number }>("POST", `/vote/${target}/${enc(id)}`, { body: { on } }),
  accept: (postId: string, commentId: string) => request<PostFull>("POST", `/posts/${enc(postId)}/accept/${enc(commentId)}`),
  join: (id: string, message: string | null) => request<PostFull>("POST", `/posts/${enc(id)}/join`, { body: { message } }),
  decide: (requestId: string, status: "accepted" | "declined") =>
    request<PostFull>("PATCH", `/post-requests/${enc(requestId)}`, { body: { status } }),
  setOpen: (id: string, on: boolean) => request<PostItem>("POST", `/posts/${enc(id)}/open`, { body: { on } }),
  report: (target: "post" | "comment", id: string, reason: string, details?: string) =>
    request<void>("POST", `/report/${target}/${enc(id)}`, { body: { reason, details: details || null } }),
  // groups
  groups: (kind?: string, city?: string) => request<GroupItem[]>("GET", "/groups", { query: { kind, city } }),
  group: (slug: string) => request<GroupItem>("GET", `/groups/${enc(slug)}`),
  createGroup: (data: Record<string, unknown>) => request<GroupItem>("POST", "/groups", { body: data }),
  updateGroup: (id: string, data: Record<string, unknown>) => request<GroupItem>("PUT", `/groups/${enc(id)}`, { body: data }),
  joinGroup: (id: string, message: string | null) => request<GroupItem>("POST", `/groups/${enc(id)}/join`, { body: { message } }),
  leaveGroup: (id: string) => request<GroupItem>("POST", `/groups/${enc(id)}/leave`),
  groupMembers: (id: string) => request<GroupMemberItem[]>("GET", `/groups/${enc(id)}/members`),
  decideMember: (id: string, userId: string, on: boolean) =>
    request<GroupMemberItem[]>("POST", `/groups/${enc(id)}/members/${enc(userId)}`, { body: { on } }),
  // polls
  polls: (active = true) => request<PollItem[]>("GET", "/polls", { query: { active } }),
  votePoll: (id: string, option: number) => request<PollItem>("POST", `/polls/${enc(id)}/vote`, { body: { option } }),
  createPoll: (data: { question: string; options: string[]; closes_at: string | null }) =>
    request<PollItem>("POST", "/admin/polls", { body: data }),
  closePoll: (id: string) => request<PollItem>("POST", `/admin/polls/${enc(id)}/close`),
  // points & invites
  leaderboard: (month?: string) => request<Leaderboard>("GET", "/leaderboard", { query: { month } }),
  invite: () => request<{ code: string; joined: number; qualified: number }>("GET", "/invite"),
  // ambassadors
  ambassadors: () => request<AmbassadorItem[]>("GET", "/ambassadors"),
  ambassadorDash: () => request<AmbassadorDash>("GET", "/ambassador"),
  applyAmbassador: (university: string, motivation: string) =>
    request<AmbassadorDash>("POST", "/ambassador/apply", { body: { university, motivation } }),
  taskDone: (id: string, on: boolean) => request<AmbassadorDash>("POST", `/ambassador/tasks/${enc(id)}`, { body: { on } }),
  adminAmbassadors: () => request<AmbassadorItem[]>("GET", "/admin/ambassadors"),
  setAmbassador: (userId: string, status: string) =>
    request<AmbassadorItem[]>("PATCH", `/admin/ambassadors/${enc(userId)}`, { body: { status } }),
  tasks: () => request<AmbassadorTaskItem[]>("GET", "/admin/ambassador-tasks"),
  addTask: (data: Record<string, unknown>) => request<AmbassadorTaskItem[]>("POST", "/admin/ambassador-tasks", { body: data }),
  deleteTask: (id: string) => request<AmbassadorTaskItem[]>("DELETE", `/admin/ambassador-tasks/${enc(id)}`),
  // mentorship
  mentors: (field?: string) => request<MentorItem[]>("GET", "/mentors", { query: { field } }),
  myMentor: () => request<MentorItem | null>("GET", "/mentors/me"),
  becomeMentor: (data: Record<string, unknown>) => request<MentorItem>("POST", "/mentors/me", { body: data }),
  requestSession: (mentorId: string, data: Record<string, unknown>) =>
    request<MentorshipItem[]>("POST", `/mentors/${enc(mentorId)}/request`, { body: data }),
  sessions: () => request<MentorshipItem[]>("GET", "/mentorship"),
  decideSession: (id: string, status: string, response: string | null) =>
    request<MentorshipItem[]>("PATCH", `/mentorship/${enc(id)}`, { body: { status, response } }),
  adminMentors: (status = "pending") => request<MentorItem[]>("GET", "/admin/mentors", { query: { status } }),
  setMentor: (userId: string, status: string) => request<MentorItem[]>("PATCH", `/admin/mentors/${enc(userId)}`, { body: { status } }),
  // moderation
  queue: () => request<PostItem[]>("GET", "/admin/community/queue"),
  moderate: (id: string, status: string) => request<PostItem>("PATCH", `/admin/posts/${enc(id)}`, { body: { status } }),
  reports: (status = "open") => request<ContentReportItem[]>("GET", "/admin/content-reports", { query: { status } }),
  actReport: (id: string, status: "dismissed" | "action_taken", hide: boolean) =>
    request<void>("PATCH", `/admin/content-reports/${enc(id)}`, { body: { status, hide } }),
};
