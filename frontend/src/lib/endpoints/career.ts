import { request, uploadFile } from "@/lib/api";
import type { Page } from "@/types";
import type {
  Career,
  CareerBasicsPayload,
  CareerSettingsPayload,
  EntryKind,
  JsonRecord,
  PeopleQuery,
  PersonCard,
  PublicProfile,
  Recommendation,
  Spotlight,
  UniversityCount,
  UploadInfo,
} from "@/types/career";

const enc = encodeURIComponent;

export const filesApi = {
  upload: (kind: string, file: File) => {
    const form = new FormData();
    form.append("kind", kind);
    form.append("file", file);
    return uploadFile<UploadInfo>("/files", form);
  },
  remove: (id: string) => request<void>("DELETE", `/files/${enc(id)}`),
};

export const careerApi = {
  get: () => request<Career>("GET", "/career"),
  saveBasics: (data: CareerBasicsPayload) =>
    request<Career>("PUT", "/career/basics", { body: data }),
  update: (data: CareerSettingsPayload) =>
    request<Career>("PATCH", "/career", { body: data }),
  addEntry: (kind: EntryKind, data: JsonRecord, fileId?: string | null) =>
    request<Career>("POST", `/career/entries/${kind}`, {
      body: { data, file_id: fileId ?? null },
    }),
  updateEntry: (id: string, data: JsonRecord, fileId?: string | null) =>
    request<Career>("PUT", `/career/entries/${enc(id)}`, {
      body: { data, file_id: fileId ?? null },
    }),
  deleteEntry: (id: string) =>
    request<Career>("DELETE", `/career/entries/${enc(id)}`),
  recommendations: () =>
    request<Recommendation[]>("GET", "/career/recommendations"),
  setRecommendation: (id: string, status: "approved" | "hidden") =>
    request<Recommendation[]>("PATCH", `/career/recommendations/${enc(id)}`, {
      body: { status },
    }),
};

export const peopleApi = {
  list: (q: PeopleQuery = {}) =>
    request<Page<PersonCard>>("GET", "/people", { query: { ...q } }),
  get: (username: string) =>
    request<PublicProfile>("GET", `/people/${enc(username)}`),
  universities: () => request<UniversityCount[]>("GET", "/people/universities"),
  spotlight: () => request<Spotlight[]>("GET", "/people/spotlight"),
  endorse: (username: string, skill: string, on: boolean) =>
    request<Record<string, number>>("POST", `/people/${enc(username)}/endorse`, {
      query: { skill, on },
    }),
  recommend: (username: string, relation: string, body: string) =>
    request<{ message: string }>(
      "POST",
      `/people/${enc(username)}/recommendations`,
      { body: { relation, body } },
    ),
  adminFlag: (
    userId: string,
    flag: "verified" | "spotlight",
    value: boolean,
    note?: string,
  ) =>
    request<void>("PATCH", `/admin/members/${enc(userId)}/${flag}`, {
      body: { value, note: note ?? null },
    }),
};
