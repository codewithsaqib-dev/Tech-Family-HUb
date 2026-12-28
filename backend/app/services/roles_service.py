"""Fix List 2 #2 and #17: roles and permissions, shared by the admin Team page and the company Team page.

scope "admin":   roles of the site team (Super Admin manages them), people are admin accounts.
scope "company": roles of one company (company_id = the owner account), people are its team members.
"""

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import BadRequest, Conflict, NotFound
from app.core.permissions import clean, unknown
from app.models import StaffRole, User
from app.models.enums import Role
from app.schemas.team import RoleIn, RoleOut
from app.services.audit import log_action


class RolesService:
    def __init__(self, session: AsyncSession, scope: str, company_id: uuid.UUID | None = None) -> None:
        assert scope in ("admin", "company")
        assert (scope == "company") == (company_id is not None)
        self.session = session
        self.scope = scope
        self.company_id = company_id

    # ---------------- helpers ----------------
    def _check(self, perms: list[str]) -> list[str]:
        bad = unknown(perms, self.scope)
        if bad:
            raise BadRequest("Unknown permission: " + ", ".join(bad[:5]))
        return clean(perms, self.scope)

    def _team_filter(self):  # type: ignore[no-untyped-def]
        if self.scope == "admin":
            return (User.role == Role.ADMIN, User.is_super_admin.is_(False))
        return (User.company_owner_id == self.company_id,)

    def _roles_q(self):  # type: ignore[no-untyped-def]
        stmt = select(StaffRole).where(StaffRole.scope == self.scope)
        if self.company_id is None:
            return stmt.where(StaffRole.company_id.is_(None))
        return stmt.where(StaffRole.company_id == self.company_id)

    async def _get(self, role_id: uuid.UUID) -> StaffRole:
        role = (await self.session.execute(self._roles_q().where(StaffRole.id == role_id))).scalar_one_or_none()
        if role is None:
            raise NotFound("Role not found.")
        return role

    async def by_name(self, name: str) -> StaffRole | None:
        stmt = self._roles_q().where(func.lower(StaffRole.name) == name.strip().lower())
        return (await self.session.execute(stmt)).scalar_one_or_none()

    @staticmethod
    def _out(role: StaffRole, members: int) -> RoleOut:
        return RoleOut(id=role.id, name=role.name, permissions=role.permissions, members=members, created_at=role.created_at)

    # ---------------- roles ----------------
    async def list_roles(self) -> list[RoleOut]:
        roles = (await self.session.execute(self._roles_q().order_by(func.lower(StaffRole.name)))).scalars().all()
        counts = dict(
            (await self.session.execute(
                select(User.staff_role_id, func.count()).where(*self._team_filter(), User.staff_role_id.is_not(None))
                .group_by(User.staff_role_id)
            )).all()
        )
        return [self._out(r, int(counts.get(r.id, 0))) for r in roles]

    async def create_role(self, actor: User, data: RoleIn) -> list[RoleOut]:
        await self._new_role(data.name, data.permissions)
        self._log(actor, "role.create", None, f"Made the role {data.name}")
        await self._commit()
        return await self.list_roles()

    async def _new_role(self, name: str, perms: list[str]) -> StaffRole:
        if await self.by_name(name) is not None:
            raise Conflict(f"There is already a role called {name}.")
        role = StaffRole(scope=self.scope, company_id=self.company_id, name=name.strip(), permissions=self._check(perms))
        self.session.add(role)
        await self.session.flush()
        return role

    async def update_role(self, actor: User, role_id: uuid.UUID, data: RoleIn) -> list[RoleOut]:
        role = await self._get(role_id)
        other = await self.by_name(data.name)
        if other is not None and other.id != role.id:
            raise Conflict(f"There is already a role called {data.name}.")
        role.name = data.name.strip()
        role.permissions = self._check(data.permissions)
        await self.session.flush()
        await self.refresh_members(role)
        self._log(actor, "role.update", role.id, f"Changed the role {role.name}: {', '.join(role.permissions) or 'no permissions'}")
        await self._commit()
        return await self.list_roles()

    async def delete_role(self, actor: User, role_id: uuid.UUID) -> list[RoleOut]:
        role = await self._get(role_id)
        members = (await self.session.execute(
            select(User).where(*self._team_filter(), User.staff_role_id == role.id)
        )).scalars().all()
        if members:
            raise BadRequest(
                f"{len(members)} team member(s) have this role. Give them another role first, then delete it."
            )
        self._log(actor, "role.delete", role.id, f"Deleted the role {role.name}")
        await self.session.delete(role)
        await self._commit()
        return await self.list_roles()

    async def refresh_members(self, role: StaffRole) -> None:
        """Everyone with this role gets its new name and permissions (plus their own extra ones)."""
        members = (await self.session.execute(
            select(User).where(*self._team_filter(), User.staff_role_id == role.id)
        )).scalars().all()
        for u in members:
            u.role_title = role.name
            u.admin_permissions = clean([*role.permissions, *u.extra_permissions], self.scope)
        await self.session.flush()

    # ---------------- people ----------------
    async def assign(self, person: User, role_name: str, role_permissions: list[str] | None, extra: list[str]) -> StaffRole:
        """Give a person a role (typed or picked; a new name makes the role) and extra permissions.
        For a new role name, `role_permissions` are what it gives."""
        role = await self.by_name(role_name)
        if role is None:
            role = await self._new_role(role_name, role_permissions or [])
        elif role_permissions is not None and sorted(set(role_permissions)) != sorted(role.permissions):
            # The owner changed the ticks of an existing role while adding the person: the role changes for everyone.
            role.permissions = self._check(role_permissions)
            await self.session.flush()
            await self.refresh_members(role)
        person.staff_role_id = role.id
        person.role_title = role.name
        person.extra_permissions = self._check(extra)
        person.admin_permissions = clean([*role.permissions, *person.extra_permissions], self.scope)
        return role

    def _log(self, actor: User, action: str, target_id: uuid.UUID | None, summary: str) -> None:
        # The admin activity log (#108) is for the site team; company teams are not written there.
        if self.scope == "admin":
            log_action(self.session, actor, action, "staff_role", target_id, summary)

    async def _commit(self) -> None:
        try:
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise Conflict("A role with this name already exists.") from exc

