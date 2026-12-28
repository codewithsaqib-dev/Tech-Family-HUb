import uuid
from datetime import datetime
from typing import Annotated

from pydantic import (
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.models.enums import AccountStatus, ExperienceLevel, FieldKey, LookingFor, Role
from app.schemas.common import APIModel, Name, OptionalPhone, OptionalPkMobile, OptionalUrl


def _unique(values: list) -> list:  # type: ignore[type-arg]
    seen: list = []  # type: ignore[type-arg]
    for v in values:
        if v not in seen:
            seen.append(v)
    return seen


class ProfileIn(APIModel):
    whatsapp: OptionalPkMobile = None
    # Fix List 2 #15: a phone number separate from WhatsApp (often different). Required at sign-up.
    phone: OptionalPhone = None
    city: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)
    ]
    institution: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=120)
    ] = None
    fields: Annotated[list[FieldKey], Field(min_length=1, max_length=len(FieldKey))]
    # Members only (Fix List 2 #15: companies and clients don't give a level; jobs carry their own level).
    level: ExperienceLevel | None = None
    linkedin_url: OptionalUrl = None
    github_url: OptionalUrl = None
    portfolio_url: OptionalUrl = None
    other_url: OptionalUrl = None
    # Not asked of companies (they are there to hire).
    looking_for: Annotated[list[LookingFor], Field(max_length=len(LookingFor))] = []

    @field_validator("institution", mode="before")
    @classmethod
    def _blank_institution(cls, v: object) -> object:
        return None if isinstance(v, str) and not v.strip() else v

    @field_validator("fields", "looking_for")
    @classmethod
    def _dedupe(cls, v: list) -> list:  # type: ignore[type-arg]
        return _unique(v)

    @model_validator(mode="after")
    def _one_link(self) -> "ProfileIn":
        if not any(
            [self.linkedin_url, self.github_url, self.portfolio_url, self.other_url]
        ):
            raise ValueError(
                "Add at least one link: LinkedIn, GitHub, Portfolio or Other"
            )
        return self


class ProfilePatch(APIModel):
    """Partial update; merged with the stored profile and re-validated as ProfileIn."""

    whatsapp: str | None = None
    phone: str | None = None
    city: str | None = None
    institution: str | None = None
    fields: list[FieldKey] | None = None
    level: ExperienceLevel | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    portfolio_url: str | None = None
    other_url: str | None = None
    looking_for: list[LookingFor] | None = None


class ProfileUpdateIn(APIModel):
    full_name: Name | None = None
    profile: ProfilePatch | None = None


class ProfileOut(APIModel):
    whatsapp: str | None
    phone: str | None = None
    city: str
    institution: str | None
    fields: list[FieldKey]
    level: ExperienceLevel | None
    linkedin_url: str | None
    github_url: str | None
    portfolio_url: str | None
    other_url: str | None
    looking_for: list[LookingFor]
    # Phase 3 (#18, #55, #60)
    username: str | None = None
    verified_at: datetime | None = None
    spotlight_at: datetime | None = None
    avatar_id: uuid.UUID | None = None


class UserOut(APIModel):
    id: uuid.UUID
    full_name: str
    email: EmailStr
    role: Role
    status: AccountStatus
    created_at: datetime
    profile: ProfileOut | None = None
    # #9: only set for admin accounts.
    company_owner_id: uuid.UUID | None = None
    is_super_admin: bool = False
    admin_permissions: list[str] = []
    # Fix List 2 #2/#17: the role name shown next to a team member (admin team or company team).
    role_title: str | None = None
    # #41 #48 account security flags.
    # True for Google/LinkedIn accounts that have not set their own sign-in secret yet.
    oauth_only: bool = False
    two_factor_enabled: bool = False
    two_factor_required: bool = False


class UserSummary(APIModel):
    id: uuid.UUID
    full_name: str
    email: EmailStr
    role: Role
