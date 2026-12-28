"use client";

import { useMemo } from "react";
import { api } from "@/lib/api";
import { adminRolesApi } from "@/lib/endpoints/fixlist2";
import { TeamRolesManager, type TeamAdapter } from "@/components/sections/team/TeamRolesManager";

/** #9 / Fix List 2 #2: the Super Admin's team page: roles he names himself, exact permissions, team members. */
export function TeamManager() {
  const adapter = useMemo<TeamAdapter>(
    () => ({
      catalog: adminRolesApi.catalog,
      roles: adminRolesApi.list,
      createRole: adminRolesApi.create,
      updateRole: adminRolesApi.update,
      deleteRole: adminRolesApi.remove,
      members: async () =>
        (await api.admin.admins()).map((a) => ({
          id: a.id,
          full_name: a.full_name,
          email: a.email,
          status: a.status,
          role_title: a.role_title,
          extra_permissions: a.extra_permissions ?? [],
          permissions: a.admin_permissions,
          last_login_at: a.last_login_at,
          is_owner: a.is_super_admin,
        })),
      add: (d) => api.admin.createAdmin(d),
      update: (id, d) => api.admin.updateAdmin(id, d),
      remove: (id) => api.admin.removeAdmin(id),
      resetPassword: (id, pw) => api.admin.resetAdminPassword(id, pw),
    }),
    [],
  );
  return <TeamRolesManager adapter={adapter} scope="admin" ownerLabel="Super Admin" />;
}
