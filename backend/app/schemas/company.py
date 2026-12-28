"""#40 company profile, #32 public company page, #101 recruiters, #131 watch list, #57 follows."""

import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import EmailStr, Field, StringConstraints, field_validator

from app.models.enums import FieldKey
from app.schemas.common import APIModel, HttpUrlStr, Name, OptionalPhone, OptionalUrl

Txt = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]


class ContactPerson(APIModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
    # Typed by the person (no dropdown): CEO, Founder, Manager, HR...
    designation: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    email: EmailStr
    phone: Annotated[str, StringConstraints(strip_whitespace=True, min_length=7, max_length=20)]
    whatsapp: Annotated[str, StringConstraints(strip_whitespace=True, min_length=7, max_length=20)]
    profile_url: HttpUrlStr


class Socials(APIModel):
    facebook: OptionalUrl = None
    instagram: OptionalUrl = None
    github: OptionalUrl = None


class Culture(APIModel):
    benefits: Annotated[list[Tag], Field(max_length=15)] = []
    office_life: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=1500)] = None
    photo_ids: Annotated[list[uuid.UUID], Field(max_length=8)] = []


class CompanyProfilePatch(APIModel):
    """Saved step by step; completeness is checked before submitting for verification."""

    slug: Annotated[str | None, StringConstraints(strip_whitespace=True, to_lower=True, max_length=60)] = None
    company_name: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)] = None
    logo_id: uuid.UUID | None = None
    about: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=3000)] = None
    founded_year: Annotated[int | None, Field(ge=1950, le=2100)] = None
    fields: Annotated[list[FieldKey], Field(max_length=14)] | None = None
    services: Annotated[list[Tag], Field(max_length=20)] | None = None
    team_size: Literal["1-10", "11-50", "51-200", "200+"] | None = None
    country: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=56)] = None
    province: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=80)] = None
    city: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=80)] = None
    address: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=200)] = None
    work_mode: Literal["onsite", "remote", "hybrid"] | None = None
    website: OptionalUrl = None
    official_email: EmailStr | None = None
    office_phone: OptionalPhone = None
    linkedin_page: OptionalUrl = None
    registration_type: Literal["secp", "ntn", "pseb", "foreign"] | None = None
    registration_number: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=60)] = None
    registration_doc_id: uuid.UUID | None = None
    contact: ContactPerson | None = None
    authorization_letter_id: uuid.UUID | None = None
    office_photo_ids: Annotated[list[uuid.UUID], Field(max_length=6)] | None = None
    show_office_photos: bool | None = None
    maps_url: OptionalUrl = None
    socials: Socials | None = None
    hiring_roles: Annotated[list[Tag], Field(max_length=20)] | None = None
    offers_internships: bool | None = None
    culture: Culture | None = None

    @field_validator("slug")
    @classmethod
    def _slug(cls, v: str | None) -> str | None:
        import re

        if not v:
            return None
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]{2,59}", v):
            raise ValueError("Use 3-60 letters, numbers or hyphens (e.g. swat-soft)")
        return v


class CompanyProfileOut(APIModel):
    user_id: uuid.UUID
    slug: str | None
    company_name: str | None
    logo_id: uuid.UUID | None
    about: str | None
    founded_year: int | None
    fields: list[str]
    services: list[str]
    team_size: str | None
    country: str | None
    province: str | None
    city: str | None
    address: str | None
    work_mode: str | None
    website: str | None
    official_email: str | None
    office_phone: str | None
    linkedin_page: str | None
    registration_type: str | None
    registration_number: str | None
    registration_doc_id: uuid.UUID | None
    contact: dict[str, Any]
    authorization_letter_id: uuid.UUID | None
    office_photo_ids: list[uuid.UUID]
    show_office_photos: bool
    maps_url: str | None
    socials: dict[str, Any]
    hiring_roles: list[str]
    offers_internships: bool | None
    culture: dict[str, Any]
    submitted_at: datetime | None
    missing: list[str] = []
    # Fix List 2 #18: "Your profile is 40% complete".
    percent: int = 0
    is_complete: bool = False
    is_verified: bool = False
    is_owner: bool = True
    followers: int = 0


class AdminCompanyOut(CompanyProfileOut):
    account_email: str
    account_name: str
    account_status: str
    verification: dict[str, Any]
    checklist_complete: bool


class VerificationIn(APIModel):
    registration_checked: bool | None = None
    documents_reviewed: bool | None = None
    letter_reviewed: bool | None = None
    photos_reviewed: bool | None = None
    call_done: bool | None = None
    call_outcome: Literal["genuine", "doubtful", "fake"] | None = None
    call_notes: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=1000)] = None


class CompanyCard(APIModel):
    user_id: uuid.UUID
    slug: str
    company_name: str
    logo_id: uuid.UUID | None
    city: str | None
    work_mode: str | None
    fields: list[str]
    team_size: str | None
    offers_internships: bool | None
    open_jobs: int = 0


class CompanyPublicOut(CompanyCard):
    about: str | None
    founded_year: int | None
    services: list[str]
    country: str | None
    website: str | None
    linkedin_page: str | None
    socials: dict[str, Any]
    hiring_roles: list[str]
    office_photo_ids: list[uuid.UUID]
    maps_url: str | None
    culture: dict[str, Any]
    followers: int
    is_following: bool
    is_owner: bool
    reviews: dict[str, Any] = {}


RoleName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60)]
PermList = Annotated[list[Annotated[str, StringConstraints(max_length=60)]], Field(max_length=40)]


class RecruiterIn(APIModel):
    """Fix List 2 #17: add a company team member with a role name the company types (Manager, Recruiter, HR,
    Computer Operator...) and exactly what they may do."""

    full_name: Name
    email: EmailStr
    password: Annotated[str, StringConstraints(min_length=8, max_length=128)]
    role_name: RoleName = "Recruiter"
    # Ticks for a NEW role name (or changed ticks for an existing role, which changes it for everyone).
    role_permissions: PermList | None = None
    # Extra permissions for this person only.
    permissions: PermList = []

    @field_validator("email")
    @classmethod
    def _lower(cls, v: str) -> str:
        return v.lower()


class RecruiterUpdateIn(APIModel):
    role_name: RoleName
    role_permissions: PermList | None = None
    permissions: PermList = []
    status: Literal["active", "suspended"] = "active"


class RecruiterOut(APIModel):
    id: uuid.UUID
    full_name: str
    email: str
    status: str
    last_login_at: datetime | None
    created_at: datetime
    staff_role_id: uuid.UUID | None = None
    role_title: str | None = None
    extra_permissions: list[str] = []
    # Effective permissions (role + extra).
    permissions: list[str] = []


class WatchlistIn(APIModel):
    kind: Literal["email", "phone", "name", "domain", "registration"]
    value: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=254)]
    note: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None


class WatchlistOut(APIModel):
    id: uuid.UUID
    kind: str
    value: str
    note: str | None
    created_at: datetime


class CompanyOverviewOut(APIModel):
    """Fix List 2 #18: one row in the admin's list of every company, with how much it has filled."""

    id: uuid.UUID
    account_name: str
    email: str
    status: str
    created_at: datetime
    company_name: str | None
    contact_name: str | None
    contact_email: str | None
    whatsapp: str | None
    phone: str | None
    percent: int
    missing: list[str]
    # incomplete | complete (waiting for the admin) | verified
    state: str
    submitted_at: datetime | None
    last_contacted_at: datetime | None
    follow_up_note: str | None


class FollowUpIn(APIModel):
    note: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None
    contacted: bool = False
