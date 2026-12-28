"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { KeyRound, Pencil, Plus, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { passwordSchema } from "@/lib/validators";
import type { PermissionArea, StaffRole } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { describePermissions, PermissionPicker } from "@/components/sections/team/PermissionPicker";

/** One person in the team list (admin team or company team). */
export interface TeamMember {
  id: string;
  full_name: string;
  email: string;
  status: string;
  role_title: string | null;
  extra_permissions: string[];
  permissions: string[];
  last_login_at: string | null;
  /** The Super Admin / company owner: shown, never edited here. */
  is_owner?: boolean;
}

export interface MemberPayload {
  role_name: string;
  role_permissions: string[] | null;
  permissions: string[];
}

/** What the page needs from the API: the admin Team page and the company Team page pass different ones. */
export interface TeamAdapter {
  catalog: () => Promise<PermissionArea[]>;
  roles: () => Promise<StaffRole[]>;
  createRole: (name: string, perms: string[]) => Promise<StaffRole[]>;
  updateRole: (id: string, name: string, perms: string[]) => Promise<StaffRole[]>;
  deleteRole: (id: string) => Promise<StaffRole[]>;
  members: () => Promise<TeamMember[]>;
  add: (data: MemberPayload & { full_name: string; email: string; password: string }) => Promise<unknown>;
  update: (id: string, data: MemberPayload & { status: "active" | "suspended" }) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
  resetPassword?: (id: string, password: string) => Promise<unknown>;
}

const ROLE_SUGGESTIONS_ADMIN = ["Admin", "Manager", "Moderator", "Salesman", "Content Writer"];
const ROLE_SUGGESTIONS_COMPANY = ["Manager", "Recruiter", "HR", "Computer Operator", "CEO"];

/** Fix List 2 #2 and #17: Roles & Permissions plus the team list, built once for both teams.
 *  The owner makes roles (any name), ticks exactly what each may do, adds people with a role (picked or typed:
 *  a new name makes the role) and, if needed, extra permissions for one person on top of the role. */
export function TeamRolesManager({
  adapter,
  scope,
  ownerLabel,
}: {
  adapter: TeamAdapter;
  scope: "admin" | "company";
  ownerLabel: string;
}) {
  const [catalog, setCatalog] = useState<PermissionArea[] | null>(null);
  const [roles, setRoles] = useState<StaffRole[] | null>(null);
  const [members, setMembers] = useState<TeamMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [roleEdit, setRoleEdit] = useState<StaffRole | "new" | null>(null);
  const [memberEdit, setMemberEdit] = useState<TeamMember | "new" | null>(null);

  const load = useCallback(async () => {
    try {
      const [c, r, m] = await Promise.all([adapter.catalog(), adapter.roles(), adapter.members()]);
      setCatalog(c);
      setRoles(r);
      setMembers(m);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [adapter]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      if (done) setNotice(done);
      await load();
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    }
  };

  if (!catalog || !roles || !members) return error ? <Alert tone="error">{error}</Alert> : <Spinner />;

  return (
    <div className="space-y-6">
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      {/* ---------------- team members ---------------- */}
      <Card as="section" aria-labelledby="team-members-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="team-members-title" className="flex items-center gap-2 font-heading text-lg font-semibold text-white">
              <Users aria-hidden="true" className="h-5 w-5 text-electric" /> Team members
            </h2>
            <p className="text-sm text-muted">Everyone who helps run this {scope === "admin" ? "website" : "company account"}, with their role.</p>
          </div>
          <Button onClick={() => setMemberEdit("new")}>
            <UserPlus aria-hidden="true" className="h-4 w-4" /> Add team member
          </Button>
        </div>
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
                  {m.full_name}
                  <Badge tone={m.is_owner ? "verified" : "blue"}>{m.is_owner ? ownerLabel : m.role_title || "No role"}</Badge>
                  {m.status === "suspended" && <Badge tone="danger">Suspended</Badge>}
                </p>
                <p className="truncate text-xs text-muted">{m.email}</p>
                <p className="mt-1 text-xs text-muted">
                  {m.is_owner ? "Can do everything, and is the only one who manages the team." : describePermissions(catalog, m.permissions)}
                  {!m.is_owner && m.extra_permissions.length > 0 && (
                    <span className="text-sunset"> · {m.extra_permissions.length} extra</span>
                  )}
                </p>
                <p className="text-[11px] text-muted">Last login: {m.last_login_at ? formatDate(m.last_login_at) : "never"}</p>
              </div>
              {!m.is_owner && (
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setMemberEdit(m)}>
                    <Pencil aria-hidden="true" className="h-4 w-4" /> Edit
                  </Button>
                  {adapter.resetPassword && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const pw = window.prompt(`New password for ${m.full_name} (8+ characters with letters and a number):`);
                        if (!pw) return;
                        const ok = passwordSchema.safeParse(pw);
                        if (!ok.success) return setError(ok.error.issues[0]?.message ?? "Password is too weak");
                        void run(() => adapter.resetPassword!(m.id, pw), `Password changed for ${m.full_name}. They were logged out everywhere.`);
                      }}
                    >
                      <KeyRound aria-hidden="true" className="h-4 w-4" /> Password
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      if (window.confirm(`Remove ${m.full_name} from the team? Their login stops working.`))
                        void run(() => adapter.remove(m.id), `${m.full_name} was removed.`);
                    }}
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" /> Remove
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {/* ---------------- roles ---------------- */}
      <Card as="section" aria-labelledby="roles-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="roles-title" className="flex items-center gap-2 font-heading text-lg font-semibold text-white">
              <ShieldCheck aria-hidden="true" className="h-5 w-5 text-electric" /> Roles & permissions
            </h2>
            <p className="text-sm text-muted">
              Make a role, tick exactly what it may do, then give it to people. Change a role and everyone with it changes.
            </p>
          </div>
          <Button variant="outline" onClick={() => setRoleEdit("new")}>
            <Plus aria-hidden="true" className="h-4 w-4" /> New role
          </Button>
        </div>
        {roles.length === 0 ? (
          <p className="text-sm text-muted">No roles yet. Make one here, or type a new role name while adding a team member.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {roles.map((r) => (
              <li key={r.id} className="rounded-tile border border-line p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-white">{r.name}</p>
                    <p className="text-xs text-muted">{r.members === 1 ? "1 person" : `${r.members} people`}</p>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" aria-label={`Edit the role ${r.name}`} onClick={() => setRoleEdit(r)}>
                      <Pencil aria-hidden="true" className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete the role ${r.name}`}
                      onClick={() => {
                        if (window.confirm(`Delete the role ${r.name}?`)) void run(() => adapter.deleteRole(r.id), `The role ${r.name} was deleted.`);
                      }}
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink">{describePermissions(catalog, r.permissions)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {roleEdit && (
        <RoleDialog
          catalog={catalog}
          role={roleEdit === "new" ? null : roleEdit}
          onClose={() => setRoleEdit(null)}
          onSave={async (name, perms) => {
            const ok = await run(
              () => (roleEdit === "new" ? adapter.createRole(name, perms) : adapter.updateRole(roleEdit.id, name, perms)),
              roleEdit === "new" ? `The role ${name} is ready.` : `The role ${name} was changed for everyone who has it.`,
            );
            if (ok) setRoleEdit(null);
          }}
        />
      )}
      {memberEdit && (
        <MemberDialog
          scope={scope}
          catalog={catalog}
          roles={roles}
          member={memberEdit === "new" ? null : memberEdit}
          onClose={() => setMemberEdit(null)}
          onSave={async (data) => {
            const ok = await run(
              () =>
                memberEdit === "new"
                  ? adapter.add(data as MemberPayload & { full_name: string; email: string; password: string })
                  : adapter.update(memberEdit.id, { ...data, status: data.status ?? "active" }),
              memberEdit === "new"
                ? `${data.full_name} can now log in with ${data.email}. Share the password privately.`
                : "Saved.",
            );
            if (ok) setMemberEdit(null);
          }}
        />
      )}
    </div>
  );
}

function RoleDialog({
  catalog,
  role,
  onClose,
  onSave,
}: {
  catalog: PermissionArea[];
  role: StaffRole | null;
  onClose: () => void;
  onSave: (name: string, perms: string[]) => Promise<void>;
}) {
  const [name, setName] = useState(role?.name ?? "");
  const [perms, setPerms] = useState<string[]>(role?.permissions ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal open title={role ? `Edit the role ${role.name}` : "New role"} onClose={onClose} wide>
      <div className="space-y-4">
        <FormField id="role-name" label="Role name" required hint="Any name: Manager, Salesman, Moderator, Recruiter, HR...">
          <Input id="role-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <div>
          <p className="label">What may this role do?</p>
          <PermissionPicker idPrefix="role" catalog={catalog} value={perms} onChange={setPerms} />
        </div>
        {err && <Alert tone="error">{err}</Alert>}
        <div className="flex gap-2">
          <Button
            loading={busy}
            onClick={async () => {
              if (name.trim().length < 2) return setErr("Type a role name (2 or more letters).");
              setBusy(true);
              await onSave(name.trim(), perms);
              setBusy(false);
            }}
          >
            Save role
          </Button>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Modal>
  );
}

function MemberDialog({
  scope,
  catalog,
  roles,
  member,
  onClose,
  onSave,
}: {
  scope: "admin" | "company";
  catalog: PermissionArea[];
  roles: StaffRole[];
  member: TeamMember | null;
  onClose: () => void;
  onSave: (data: MemberPayload & { full_name: string; email: string; password: string; status?: "active" | "suspended" }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleName, setRoleName] = useState(member?.role_title ?? "");
  const [rolePerms, setRolePerms] = useState<string[]>([]);
  const [editRole, setEditRole] = useState(false);
  const [extra, setExtra] = useState<string[]>(member?.extra_permissions ?? []);
  const [showExtra, setShowExtra] = useState(Boolean(member?.extra_permissions.length));
  const [status, setStatus] = useState<"active" | "suspended">(member?.status === "suspended" ? "suspended" : "active");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const existing = useMemo(
    () => roles.find((r) => r.name.trim().toLowerCase() === roleName.trim().toLowerCase()) ?? null,
    [roles, roleName],
  );
  // A new role starts empty; an existing one shows its ticks (and may be changed for everyone).
  useEffect(() => {
    setRolePerms(existing ? existing.permissions : []);
    setEditRole(false);
  }, [existing]);

  const suggestions = scope === "admin" ? ROLE_SUGGESTIONS_ADMIN : ROLE_SUGGESTIONS_COMPANY;
  const roleOptions = [...new Set([...roles.map((r) => r.name), ...suggestions])];

  const save = async () => {
    setErr(null);
    if (!member) {
      if (fullName.trim().length < 2) return setErr("Enter the full name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErr("Enter a valid email.");
      const ok = passwordSchema.safeParse(password);
      if (!ok.success) return setErr(ok.error.issues[0]?.message ?? "Password is too weak");
    }
    if (roleName.trim().length < 2) return setErr("Type or pick a role name.");
    setBusy(true);
    await onSave({
      full_name: fullName.trim(),
      email: email.trim().toLowerCase(),
      password,
      role_name: roleName.trim(),
      // New role: these ticks make it. Existing role: only sent when the owner chose to change it.
      role_permissions: !existing || editRole ? rolePerms : null,
      permissions: showExtra ? extra.filter((p) => !(existing && !editRole ? existing.permissions : rolePerms).includes(p)) : [],
      status,
    });
    setBusy(false);
  };

  const rolePermsShown = existing && !editRole ? existing.permissions : rolePerms;

  return (
    <Modal open title={member ? `Edit ${member.full_name}` : "Add team member"} onClose={onClose} wide>
      <div className="space-y-4">
        {!member && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="tm-name" label="Full name" required>
              <Input id="tm-name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="off" />
            </FormField>
            <FormField id="tm-email" label="Email (their login)" required>
              <Input id="tm-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
            </FormField>
            <FormField id="tm-pw" label="Password" required hint="8+ characters with letters and a number. Share it privately.">
              <Input id="tm-pw" type="text" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </FormField>
          </div>
        )}
        <FormField
          id="tm-role"
          label="Role"
          required
          hint={existing ? `${existing.name} already exists: ${existing.members} ${existing.members === 1 ? "person has" : "people have"} it.` : roleName.trim() ? `A new role "${roleName.trim()}" will be made with the ticks below.` : "Pick one, or type a new name."}
        >
          <Input id="tm-role" list="tm-role-list" value={roleName} maxLength={60} onChange={(e) => setRoleName(e.target.value)} placeholder="e.g. Manager" />
          <datalist id="tm-role-list">
            {roleOptions.map((r) => <option key={r} value={r} />)}
          </datalist>
        </FormField>

        {roleName.trim().length >= 2 && (
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="label m-0">What can a {roleName.trim()} do?</p>
              {existing && !editRole && (
                <button type="button" className="text-link text-xs" onClick={() => setEditRole(true)}>
                  Change this role (for everyone who has it)
                </button>
              )}
            </div>
            {existing && !editRole ? (
              <p className="rounded-tile border border-line p-3 text-sm text-ink">{describePermissions(catalog, existing.permissions)}</p>
            ) : (
              <PermissionPicker idPrefix="tm-rp" catalog={catalog} value={rolePerms} onChange={setRolePerms} />
            )}
          </div>
        )}

        <div>
          <button type="button" className="text-link text-sm" aria-expanded={showExtra} onClick={() => setShowExtra((v) => !v)}>
            {showExtra ? "Hide extra permissions" : "Give extra permissions to this person only"}
          </button>
          {showExtra && (
            <PermissionPicker idPrefix="tm-x" className="mt-3" catalog={catalog} value={extra} onChange={setExtra} locked={rolePermsShown} />
          )}
        </div>

        {member && (
          <FormField id="tm-status" label="Status">
            <Select
              id="tm-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as "active" | "suspended")}
              options={[{ value: "active", label: "Active (can log in)" }, { value: "suspended", label: "Suspended (cannot log in)" }]}
            />
          </FormField>
        )}

        {err && <Alert tone="error">{err}</Alert>}
        <div className={cn("flex gap-2")}>
          <Button loading={busy} onClick={() => void save()}>{member ? "Save" : "Add team member"}</Button>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Modal>
  );
}
