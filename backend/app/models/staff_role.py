from __future__ import annotations

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, Text, Uuid, text
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UUIDPrimaryKey


class StaffRole(UUIDPrimaryKey, Timestamps, Base):
    """Fix List 2 #2 / #17: a role name typed by the Super Admin (scope "admin") or by a company owner
    (scope "company", company_id = the owner account) and the permissions it gives. Changing a role changes
    everyone who has it."""

    __tablename__ = "staff_roles"

    scope: Mapped[str] = mapped_column(String(10), nullable=False)
    company_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(60), nullable=False)
    permissions: Mapped[list[str]] = mapped_column(
        ARRAY(Text), nullable=False, default=list, server_default=text("'{}'::text[]")
    )

    __table_args__ = (
        CheckConstraint("scope IN ('admin','company')", name="scope_known"),
        CheckConstraint("(scope = 'admin') = (company_id IS NULL)", name="company_for_company_roles"),
        # INDEX: one role name per team (case-insensitive); also the list of a team's roles.
        Index(
            "uq_staff_roles_team_name",
            "scope",
            text("coalesce(company_id, '00000000-0000-0000-0000-000000000000'::uuid)"),
            text("lower(name)"),
            unique=True,
        ),
    )
