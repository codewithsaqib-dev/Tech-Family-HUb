import { HIRING_PROCESSES, JOB_WORK_MODE_LABEL } from "@/lib/constants";
import type { Opportunity } from "@/types";

/** #66 "PKR 50,000 - 70,000 / month", "Negotiable" or null. */
export function salaryText(o: Pick<Opportunity, "salary_min" | "salary_max" | "salary_currency" | "salary_negotiable">): string | null {
  const f = (n: number) => n.toLocaleString("en-PK");
  if (o.salary_min != null || o.salary_max != null) {
    const lo = o.salary_min != null ? f(o.salary_min) : "";
    const hi = o.salary_max != null ? f(o.salary_max) : "";
    return `${o.salary_currency} ${lo}${lo && hi ? " - " : ""}${hi} / month${o.salary_negotiable ? " (negotiable)" : ""}`;
  }
  return o.salary_negotiable ? "Salary negotiable" : null;
}

export function workModeText(o: Pick<Opportunity, "work_mode" | "is_abroad">): string {
  return `${JOB_WORK_MODE_LABEL[o.work_mode] ?? o.work_mode}${o.is_abroad ? " · Company abroad" : ""}`;
}

export function hiringText(o: Pick<Opportunity, "hiring_process" | "interview_mode">): string | null {
  if (o.hiring_process === "none") return null;
  const label = HIRING_PROCESSES.find((p) => p.value === o.hiring_process)?.label ?? o.hiring_process;
  return o.interview_mode ? `${label} (interview ${o.interview_mode === "online" ? "online" : "at the office"})` : label;
}
