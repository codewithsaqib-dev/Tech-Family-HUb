"""#9 admin team (Super Admin only), #108 audit log, #21 insights for the admin dashboard."""

import uuid
from datetime import timedelta

from sqlalchemy import func, literal_column, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import today_local
from app.core.config import settings
from app.core.errors import BadRequest, Conflict, NotFound
from app.core.pagination import clamp_limit, encode_cursor
from app.core.security import hash_password
from app.models import Opportunity, Profile, User
from app.models.enums import AccountStatus, Role
from app.repositories.admin_action_repo import AdminActionRepository
from app.repositories.token_repo import TokenRepository
from app.repositories.user_repo import UserRepository
from app.schemas.common import Page
from app.schemas.team import (
    AdminActionOut,
    AdminOut,
    CountItem,
    DayCount,
    InsightsOut,
    RoleIn,
    RoleOut,
    TeamMemberIn,
    TeamMemberUpdateIn,
)
from app.services.audit import log_action
from app.services.roles_service import RolesService


class TeamService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.tokens = TokenRepository(session)
        self.actions = AdminActionRepository(session)

    # ---- Admin team (#9) with roles and permissions (Fix List 2 #2) ----

    @property
    def roles(self) -> RolesService:
        return RolesService(self.session, "admin")

    async def list_admins(self) -> list[AdminOut]:
        stmt = (
            select(User)
            .where(User.role == Role.ADMIN)
            .order_by(User.is_super_admin.desc(), User.created_at)
        )
        return [
            AdminOut.model_validate(u)
            for u in (await self.session.execute(stmt)).scalars().all()
        ]

    async def list_roles(self) -> list[RoleOut]:
        return await self.roles.list_roles()

    async def create_role(self, actor: User, data: RoleIn) -> list[RoleOut]:
        return await self.roles.create_role(actor, data)

    async def update_role(self, actor: User, role_id: uuid.UUID, data: RoleIn) -> list[RoleOut]:
        return await self.roles.update_role(actor, role_id, data)

    async def delete_role(self, actor: User, role_id: uuid.UUID) -> list[RoleOut]:
        return await self.roles.delete_role(actor, role_id)

    async def create_admin(self, actor: User, data: TeamMemberIn) -> AdminOut:
        """Add a team member (admin, manager, salesman...) with the role name Saqib types or picks."""
        if await self.users.get_by_email(data.email) is not None:
            raise Conflict("An account with this email already exists.")
        u = User(
            email=data.email,
            password_hash=hash_password(data.password),
            full_name=data.full_name,
            role=Role.ADMIN,
            status=AccountStatus.ACTIVE,
            is_super_admin=False,
            admin_permissions=[],
        )
        self.session.add(u)
        try:
            await self.session.flush()
        except IntegrityError as exc:
            await self.session.rollback()
            raise Conflict("An account with this email already exists.") from exc
        role = await self.roles.assign(u, data.role_name, data.role_permissions, data.permissions)
        log_action(
            self.session,
            actor,
            "admin.create",
            "user",
            u.id,
            f"Added team member {u.full_name} ({u.email}) as {role.name}"
            + (f", extra: {', '.join(u.extra_permissions)}" if u.extra_permissions else ""),
        )
        await self.session.commit()
        return AdminOut.model_validate(u)

    async def _other_admin(self, actor: User, admin_id: uuid.UUID) -> User:
        u = await self.users.get(admin_id)
        if u is None or u.role != Role.ADMIN:
            raise NotFound("Admin not found.")
        if u.is_super_admin or u.id == actor.id:
            raise BadRequest("The Super Admin account cannot be changed here.")
        return u

    async def update_admin(
        self, actor: User, admin_id: uuid.UUID, data: TeamMemberUpdateIn
    ) -> AdminOut:
        u = await self._other_admin(actor, admin_id)
        role = await self.roles.assign(u, data.role_name, data.role_permissions, data.permissions)
        new_status = (
            AccountStatus.SUSPENDED
            if data.status == "suspended"
            else AccountStatus.ACTIVE
        )
        if new_status != u.status:
            u.status = new_status
            if new_status == AccountStatus.SUSPENDED:
                await self.tokens.revoke_all_for_user(u.id)
        log_action(
            self.session,
            actor,
            "admin.update",
            "user",
            u.id,
            f"Updated team member {u.full_name}: {data.status}, role {role.name}"
            + (f", extra: {', '.join(u.extra_permissions)}" if u.extra_permissions else ""),
        )
        await self.session.commit()
        return AdminOut.model_validate(u)

    async def reset_admin_password(
        self, actor: User, admin_id: uuid.UUID, password: str
    ) -> None:
        u = await self._other_admin(actor, admin_id)
        u.password_hash = hash_password(password)
        await self.tokens.revoke_all_for_user(u.id)
        log_action(
            self.session,
            actor,
            "admin.reset_password",
            "user",
            u.id,
            f"Reset the password of {u.full_name}",
        )
        await self.session.commit()

    async def remove_admin(self, actor: User, admin_id: uuid.UUID) -> None:
        u = await self._other_admin(actor, admin_id)
        log_action(
            self.session,
            actor,
            "admin.remove",
            "user",
            u.id,
            f"Removed admin {u.full_name} ({u.email})",
        )
        await self.session.delete(u)
        await self.session.commit()

    # ---- Audit log (#108) ----

    async def list_actions(
        self, admin_id: uuid.UUID | None, cursor: str | None, limit: int | None
    ) -> Page[AdminActionOut]:
        n = clamp_limit(limit)
        rows, has_more = await self.actions.list_page(
            admin_id=admin_id, cursor=cursor, limit=n
        )
        next_cursor = (
            encode_cursor(rows[-1].created_at, rows[-1].id)
            if has_more and rows
            else None
        )
        return Page[AdminActionOut](
            items=[AdminActionOut.model_validate(r) for r in rows],
            next_cursor=next_cursor,
        )

    # ---- Insights (#21 graphs) ----

    async def insights(self) -> InsightsOut:
        today = today_local()
        start = today - timedelta(days=29)
        local_day = func.date(func.timezone(settings.TIMEZONE, User.created_at))
        rows = (
            await self.session.execute(
                select(local_day.label("day"), func.count())
                .where(User.role != Role.ADMIN, local_day >= start)
                .group_by(literal_column("day"))
            )
        ).all()
        by_day = {r[0]: int(r[1]) for r in rows}
        days = [
            DayCount(
                day=start + timedelta(days=i),
                count=by_day.get(start + timedelta(days=i), 0),
            )
            for i in range(30)
        ]

        city = func.initcap(func.lower(func.trim(Profile.city)))
        cities = (
            await self.session.execute(
                select(city.label("c"), func.count())
                .group_by(literal_column("c"))
                .order_by(func.count().desc())
                .limit(8)
            )
        ).all()

        field = func.unnest(Profile.fields).label("f")
        sub = select(field).subquery()
        fields = (
            await self.session.execute(
                select(sub.c.f, func.count())
                .group_by(sub.c.f)
                .order_by(func.count().desc())
                .limit(14)
            )
        ).all()

        types = (
            await self.session.execute(
                select(Opportunity.type, func.count()).group_by(Opportunity.type)
            )
        ).all()

        return InsightsOut(
            joins_by_day=days,
            top_cities=[CountItem(label=str(c), count=int(n)) for c, n in cities],
            top_fields=[
                CountItem(label=str(f), count=int(n)) for f, n in fields
            ],  # field keys; the site shows labels
            opportunities_by_type=[
                CountItem(
                    label=str(t.value if hasattr(t, "value") else t), count=int(n)
                )
                for t, n in types
            ],
            joined_last_30_days=sum(d.count for d in days),
            joined_last_7_days=sum(d.count for d in days[-7:]),
        )
