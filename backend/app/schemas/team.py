"""#9 admin team, #108 audit log, #21 insights, #112 bulk actions."""

import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import EmailStr, Field, StringConstraints, field_validator, model_validator

from app.schemas.auth import Password
from app.schemas.common import APIModel

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)
]


RoleName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60)]
PermList = Annotated[list[Annotated[str, StringConstraints(max_length=60)]], Field(max_length=80)]


class AdminOut(APIModel):
    """A member of the admin team (Fix List 2 #2)."""

    id: uuid.UUID
    full_name: str
    email: EmailStr
    status: str
    is_super_admin: bool
    # Effective permissions (role + extra).
    admin_permissions: list[str]
    staff_role_id: uuid.UUID | None = None
    role_title: str | None = None
    extra_permissions: list[str] = []
    created_at: datetime
    last_login_at: datetime | None


class RoleIn(APIModel):
    """Fix List 2 #2/#17: a role name the owner types and the exact permissions it gives."""

    name: RoleName
    permissions: PermList = []


class RoleOut(APIModel):
    id: uuid.UUID
    name: str
    permissions: list[str]
    members: int = 0
    created_at: datetime


class PermissionAction(APIModel):
    key: str
    label: str


class PermissionArea(APIModel):
    area: str
    label: str
    actions: list[PermissionAction]


class TeamMemberIn(APIModel):
    """Add a team member: pick an existing role or type a new role name (then `role_permissions` make the new
    role). `permissions` are extra ones for this person only, on top of the role."""

    full_name: Name
    email: EmailStr
    password: Password
    role_name: RoleName
    role_permissions: PermList | None = None
    permissions: PermList = []

    @field_validator("email")
    @classmethod
    def _lower(cls, v: str) -> str:
        return v.lower()


class TeamMemberUpdateIn(APIModel):
    role_name: RoleName
    role_permissions: PermList | None = None
    permissions: PermList = []
    status: Literal["active", "suspended"] = "active"


# Phase 2 names, kept for older clients.
AdminCreateIn = TeamMemberIn
AdminUpdateIn = TeamMemberUpdateIn


class AdminPasswordIn(APIModel):
    password: Password


class AdminActionOut(APIModel):
    id: uuid.UUID
    admin_id: uuid.UUID | None
    admin_name: str
    action: str
    target_type: str
    target_id: uuid.UUID | None
    summary: str
    created_at: datetime


class CountItem(APIModel):
    label: str
    count: int


class DayCount(APIModel):
    day: date
    count: int


class InsightsOut(APIModel):
    joins_by_day: list[DayCount]
    top_cities: list[CountItem]
    top_fields: list[CountItem]
    opportunities_by_type: list[CountItem]
    joined_last_30_days: int
    joined_last_7_days: int


class BulkReviewIn(APIModel):
    ids: list[uuid.UUID] = []
    action: Literal["approve", "reject"]
    reason: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=500)
    ] = None

    @model_validator(mode="after")
    def _check(self) -> "BulkReviewIn":
        if not 1 <= len(self.ids) <= 50:
            raise ValueError("Choose between 1 and 50 opportunities")
        if self.action == "reject" and (not self.reason or len(self.reason) < 5):
            raise ValueError("A reason (5+ characters) is required to reject")
        return self


class BulkReviewOut(APIModel):
    updated: int
    skipped: int
