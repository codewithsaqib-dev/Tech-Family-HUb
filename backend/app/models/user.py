from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

import uuid

from sqlalchemy import BigInteger, Boolean, ForeignKey, Index, String, Text, Uuid, false, text
from sqlalchemy.dialects.postgresql import ARRAY, CITEXT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey, pg_enum
from app.models.enums import AccountStatus, Role

if TYPE_CHECKING:
    from app.models.profile import Profile


class User(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "users"

    # CITEXT: case-insensitive equality and uniqueness ("Ali@X.pk" == "ali@x.pk"). The app also lowercases.
    # INDEX: unique email (login lookup).
    email: Mapped[str] = mapped_column(
        CITEXT(), unique=True, index=True, nullable=False
    )
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    role: Mapped[Role] = mapped_column(pg_enum(Role, "user_role"), nullable=False)
    # INDEX: status alone (pending-verification count).
    status: Mapped[AccountStatus] = mapped_column(
        pg_enum(AccountStatus, "account_status"), index=True, nullable=False
    )
    # Reserved for email verification; nothing sets it yet.
    email_verified_at: Mapped[datetime | None] = mapped_column(
        UTCDateTime, nullable=True
    )
    last_login_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    # #9 Admin team. Only meaningful for role=admin. The Super Admin can do everything, including managing
    # other admins; other admins can do only what admin_permissions lists (values of AdminPermission).
    is_super_admin: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    # #45 invite friends: who invited this member (their invite link).
    referred_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    # #101 recruiters: a company team member points at the company owner account.
    company_owner_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    # Fix List 2 #2/#17: the person's EFFECTIVE permissions ("area.action"): their role's permissions plus any
    # extra ones. Admin team members use the admin catalogue, company team members the company catalogue
    # (app/core/permissions.py). Kept up to date whenever a role or a person changes, so checks need no join.
    admin_permissions: Mapped[list[str]] = mapped_column(
        ARRAY(Text), nullable=False, default=list, server_default=text("'{}'::text[]")
    )
    # The role this person has, its name as shown in the team list, and permissions given on top of the role.
    staff_role_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("staff_roles.id", ondelete="SET NULL", use_alter=True), nullable=True
    )
    role_title: Mapped[str | None] = mapped_column(String(60), nullable=True)
    extra_permissions: Mapped[list[str]] = mapped_column(
        ARRAY(Text), nullable=False, default=list, server_default=text("'{}'::text[]")
    )
    # #41 accounts made with Google/LinkedIn have no password of their own until they set one.
    has_password: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    # #48 two-factor login (TOTP). Secrets are encrypted with a key derived from SECRET_KEY.
    totp_secret: Mapped[str | None] = mapped_column(String(255), nullable=True)
    totp_pending: Mapped[str | None] = mapped_column(String(255), nullable=True)
    totp_enabled_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    # Last accepted 30-second step, so the same code cannot be used twice.
    totp_last_step: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    # SHA-256 hashes of one-time recovery codes.
    recovery_codes: Mapped[list[str]] = mapped_column(
        ARRAY(String(64)), nullable=False, default=list, server_default=text("'{}'::varchar[]")
    )

    profile: Mapped[Profile | None] = relationship(
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="raise",
        foreign_keys="Profile.user_id",
    )

    __table_args__ = (
        # INDEX: newest-first member list with keyset pagination.
        Index("ix_users_created_at_id", "created_at", "id"),
        # INDEX: users(role, status) + order: role counts, "pending companies" list, admin filters.
        Index(
            "ix_users_role_status_created_at_id", "role", "status", "created_at", "id"
        ),
    )

    @property
    def company_id(self) -> uuid.UUID:
        """The company account this user acts for (itself, or its owner for a recruiter)."""
        return self.company_owner_id or self.id

    @property
    def oauth_only(self) -> bool:
        return not self.has_password

    @property
    def two_factor_enabled(self) -> bool:
        return self.totp_enabled_at is not None

    @property
    def two_factor_required(self) -> bool:
        """#48: admins and companies must turn on two-factor login (when REQUIRE_2FA_STAFF is on)."""
        from app.core.config import settings

        return settings.REQUIRE_2FA_STAFF and self.role in (Role.ADMIN, Role.COMPANY)

    def can(self, permission: str) -> bool:
        """Admin team (#9, Fix List 2 #2). `permission` is "area.action", or an area ("opportunities") meaning
        "may open this area". The Super Admin may do everything."""
        from app.core.permissions import has

        if self.role != Role.ADMIN:
            return False
        return self.is_super_admin or has(self.admin_permissions, str(permission))

    @property
    def is_company_member(self) -> bool:
        """A company team member (recruiter, manager...) rather than the company owner account."""
        return self.role == Role.COMPANY and self.company_owner_id is not None

    def company_can(self, permission: str) -> bool:
        """Fix List 2 #17: what a company team member may do. The company owner (and clients, who have no team)
        may do everything for their own account."""
        from app.core.permissions import has

        if not self.is_company_member:
            return True
        return has(self.admin_permissions, permission)
