"use client";

import { useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { companyTeamApi } from "@/lib/endpoints/fixlist2";
import { Alert } from "@/components/ui/Alert";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { TeamRolesManager, type TeamAdapter } from "@/components/sections/team/TeamRolesManager";

/** #101 several logins for one company. Fix List 2 #17: each with a role the company names itself (Manager,
 *  Recruiter, HR, Computer Operator...) and exactly the permissions it ticks. Only the company owner manages this. */
export function RecruitersManager() {
  const { user } = useAuth();
  const adapter = useMemo<TeamAdapter | null>(
    () =>
      user
        ? {
            catalog: companyTeamApi.catalog,
            roles: companyTeamApi.roles,
            createRole: companyTeamApi.createRole,
            updateRole: companyTeamApi.updateRole,
            deleteRole: companyTeamApi.removeRole,
            members: async () => [
              {
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                status: user.status,
                role_title: null,
                extra_permissions: [],
                permissions: [],
                last_login_at: null,
                is_owner: true,
              },
              ...(await companyTeamApi.members()).map((r) => ({
                id: r.id,
                full_name: r.full_name,
                email: r.email,
                status: r.status,
                role_title: r.role_title ?? null,
                extra_permissions: r.extra_permissions ?? [],
                permissions: r.permissions ?? [],
                last_login_at: r.last_login_at,
              })),
            ],
            add: (d) => companyTeamApi.add(d),
            update: (id, d) => companyTeamApi.update(id, d),
            remove: (id) => companyTeamApi.remove(id),
          }
        : null,
    [user],
  );
  if (!user || !adapter) return null;
  return (
    <>
      <DashboardHeader
        title="Company team"
        text="Add your team members with their own logins. Give each a role (Manager, Recruiter, HR...) and tick exactly what they may do."
      />
      {user.company_owner_id ? (
        <Alert tone="info">Only the company owner can add people and change their permissions.</Alert>
      ) : (
        <TeamRolesManager adapter={adapter} scope="company" ownerLabel="Company owner" />
      )}
    </>
  );
}
