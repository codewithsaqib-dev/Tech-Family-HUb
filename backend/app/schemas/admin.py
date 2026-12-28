import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, StringConstraints

from app.models.enums import Role
from app.schemas.common import APIModel, _check_http_url


class VerifyUserIn(APIModel):
    approve: bool


class AdminStatsOut(APIModel):
    members: int
    members_by_role: dict[Role, int]
    pending_opportunities: int
    approved_opportunities: int
    pending_companies: int
    messages: int
    unhandled_messages: int
    open_reports: int


def _link(v: str | None) -> str | None:
    """An https:// link or a path on this site such as /opportunities."""
    if not v:
        return None
    if v.startswith("/") and not v.startswith("//"):
        return v
    return _check_http_url(v)


class UserStatusIn(APIModel):
    status: Literal["active", "suspended"]


class AnnouncementIn(APIModel):
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)
    ]
    link: Annotated[
        str | None,
        StringConstraints(strip_whitespace=True, max_length=300),
        AfterValidator(_link),
    ] = None
    is_active: bool = True


class AnnouncementOut(APIModel):
    id: uuid.UUID
    message: str
    link: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class PublicAnnouncementOut(APIModel):
    id: uuid.UUID
    message: str
    link: str | None
