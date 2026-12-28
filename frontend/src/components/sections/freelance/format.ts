import type { AvailabilityStatus, ProjectStatus } from "@/types/phase3";

export function money(n: number, currency = "PKR"): string {
  const v = Number.isInteger(n) ? n.toLocaleString("en-PK") : n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency === "PKR" ? `Rs ${v}` : `${currency} ${v}`;
}

export function budgetText(min: number, max: number): string {
  return min === max || min === 0 ? money(max) : `${money(min)} – ${money(max)}`;
}

export const PROJECT_STATUS: Record<ProjectStatus, { label: string; tone: "blue" | "success" | "danger" | "verified" }> = {
  pending: { label: "Waiting for review", tone: "blue" },
  open: { label: "Taking proposals", tone: "success" },
  rejected: { label: "Needs changes", tone: "danger" },
  in_progress: { label: "In progress", tone: "verified" },
  completed: { label: "Completed", tone: "success" },
  closed: { label: "Closed", tone: "blue" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const AVAILABILITY: Record<AvailabilityStatus, { label: string; dot: string }> = {
  available: { label: "Available for work", dot: "bg-emerald-400" },
  limited: { label: "Limited time", dot: "bg-amber-400" },
  busy: { label: "Busy right now", dot: "bg-rose-400" },
};

export const WORKER_ROLES = ["student", "professional", "freelancer"];
export const CLIENT_ROLES = ["client", "company", "admin"];
