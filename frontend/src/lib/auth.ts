import type { AdminPermission, Role, User } from "@/types";
import { MEMBER_ROLES, POSTER_ROLES } from "@/lib/constants";

const ROLES: ReadonlyArray<Role> = [
  "student",
  "professional",
  "freelancer",
  "company",
  "client",
  "admin",
];

export function isRole(value: string | undefined | null): value is Role {
  return !!value && (ROLES as ReadonlyArray<string>).includes(value);
}

/** Where each role lands after login. */
export function homeForRole(role: Role): string {
  if (role === "admin") return "/admin";
  if (POSTER_ROLES.includes(role)) return "/dashboard/company";
  return "/dashboard";
}

/** Which roles may open a protected page. Real enforcement happens in the API. */
/** Dashboard pages every logged-in account may open (Phase 3 shared tools). */
const SHARED_PREFIXES = [
  "/dashboard/settings",
  "/dashboard/messages",
  "/dashboard/notifications",
  "/dashboard/events",
  "/dashboard/tests",
  "/dashboard/community",
  "/dashboard/learning",
  "/dashboard/projects",
  "/dashboard/freelance",
];
/** #35 Career Profile: members and clients (companies have their own company profile). */
const CAREER_PREFIXES = ["/dashboard/career", "/dashboard/applications", "/dashboard/mentorship", "/dashboard/ambassador"];

export function canAccess(pathname: string, role: Role): boolean {
  if (pathname.startsWith("/admin")) return role === "admin";
  if (SHARED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  if (CAREER_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`)))
    return role !== "admin" && role !== "company";
  if (pathname.startsWith("/dashboard/company"))
    return POSTER_ROLES.includes(role);
  if (pathname === "/dashboard/settings") return true;
  if (pathname === "/dashboard/profile") return role !== "admin";
  if (pathname.startsWith("/dashboard")) return MEMBER_ROLES.includes(role);
  return true;
}

export const PROTECTED_PREFIXES = ["/dashboard", "/admin"] as const;
export const GUEST_ONLY_PATHS = [
  "/login",
  "/register",
  "/forgot-password",
  "/join",
] as const;

/** Only allow same-site relative redirects after login. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

/** `need` is an exact permission ("area.action") or an area ("area": any permission in it). */
export function hasPermission(perms: ReadonlyArray<string> | undefined, need: string): boolean {
  const list = perms ?? [];
  if (need.includes(".")) return list.includes(need);
  return list.some((p) => p.startsWith(`${need}.`));
}

/** #9 / Fix List 2 #2: may this admin do this? The Super Admin may do everything. */
export function canAdmin(
  user: Pick<User, "role" | "is_super_admin" | "admin_permissions">,
  need: AdminPermission | "super",
): boolean {
  if (user.role !== "admin") return false;
  if (user.is_super_admin) return true;
  if (need === "super") return false;
  return hasPermission(user.admin_permissions, need);
}

/** Fix List 2 #17: may this company account do this? The owner (and clients) may do everything. */
export function canCompany(user: Pick<User, "role" | "company_owner_id" | "admin_permissions">, need: string): boolean {
  if (user.role !== "company" || !user.company_owner_id) return true;
  return hasPermission(user.admin_permissions, need);
}
