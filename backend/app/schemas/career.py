"""#35 Career Profile schemas. Entry details are stored as JSONB and checked here, per kind."""

import datetime as dt
import uuid
from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import Field, StringConstraints, field_validator, model_validator

from app.models.enums import FieldKey, Role
from app.schemas.common import APIModel, HttpUrlStr, OptionalPhone, OptionalUrl

Short = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
]
OptShort = Annotated[
    str | None, StringConstraints(strip_whitespace=True, max_length=120)
]
Place = Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=80)]
LongText = Annotated[
    str | None, StringConstraints(strip_whitespace=True, max_length=2000)
]

EDUCATION_LEVELS = (
    "matric",
    "intermediate",
    "diploma",
    "bachelors",
    "masters",
    "mphil",
    "phd",
)
GENDERS = ("male", "female", "other", "prefer_not")
WORK_STATUSES = ("open_to_work", "hiring", "freelance", "not_looking")
EMPLOYMENT_STATUSES = ("employed", "unemployed", "student", "freelancer")
SKILL_LEVELS = ("beginner", "intermediate", "expert")
LANGUAGE_LEVELS = ("basic", "fluent", "native")
RESUME_SECTIONS = (
    "summary",
    "education",
    "certificate",
    "experience",
    "skills",
    "languages",
    "honor",
    "project",
    "links",
)


def _dates_in_order(start: date | None, end: date | None) -> None:
    if start and end and end < start:
        raise ValueError("The end date must be after the start date")


class EducationData(APIModel):
    level: Literal[
        "matric", "intermediate", "diploma", "bachelors", "masters", "mphil", "phd"
    ]
    education_type: Literal["higher", "tvet"]
    degree: Short
    institute: Short
    country: Short
    province: Place = None
    district: Place = None
    city: Place = None
    start_date: date
    end_date: date | None = None
    status: Literal["completed", "in_progress", "dropped"]
    marks: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=30)
    ] = None

    @model_validator(mode="after")
    def _check(self) -> "EducationData":
        if self.status == "in_progress":
            self.end_date = None
        elif self.end_date is None:
            raise ValueError("Add the end date (or choose 'In progress')")
        _dates_in_order(self.start_date, self.end_date)
        return self


class CertificateData(APIModel):
    name: Short
    organization: Short
    certificate_number: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=60)
    ] = None
    issue_date: date | None = None
    start_date: date | None = None
    duration_months: Annotated[int | None, Field(ge=0, le=120)] = None
    status: Literal["completed", "ongoing"]
    location: OptShort = None


class ExperienceData(APIModel):
    organization: Short
    title: Short
    job_type: Literal["full_time", "part_time", "internship", "freelance", "contract"]
    location: OptShort = None
    is_remote: bool = False
    start_date: date
    end_date: date | None = None
    current: bool = False
    description: LongText = None

    @model_validator(mode="after")
    def _check(self) -> "ExperienceData":
        if self.current:
            self.end_date = None
        _dates_in_order(self.start_date, self.end_date)
        return self


class HonorData(APIModel):
    title: Short
    issuer: OptShort = None
    date: dt.date | None = None
    description: LongText = None


class ProjectData(APIModel):
    title: Short
    url: OptionalUrl = None
    tech_stack: Annotated[
        list[
            Annotated[
                str,
                StringConstraints(strip_whitespace=True, min_length=1, max_length=40),
            ]
        ],
        Field(max_length=15),
    ] = []
    description: LongText = None


ENTRY_SCHEMAS: dict[str, type[APIModel]] = {
    "education": EducationData,
    "certificate": CertificateData,
    "experience": ExperienceData,
    "honor": HonorData,
    "project": ProjectData,
}
EntryKind = Literal["education", "certificate", "experience", "honor", "project"]


class EntryIn(APIModel):
    data: dict[str, Any]
    file_id: uuid.UUID | None = None


class EntryOut(APIModel):
    id: uuid.UUID
    kind: str
    data: dict[str, Any]
    file_id: uuid.UUID | None
    sort: int


class SkillItem(APIModel):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)
    ]
    level: Literal["beginner", "intermediate", "expert"] | None = None


class LanguageItem(APIModel):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)
    ]
    level: Literal["basic", "fluent", "native"]


class LinkItem(APIModel):
    label: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)
    ]
    url: HttpUrlStr


class FreelanceInfo(APIModel):
    services: Annotated[
        list[
            Annotated[
                str,
                StringConstraints(strip_whitespace=True, min_length=1, max_length=60),
            ]
        ],
        Field(max_length=12),
    ] = []
    rate: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=60)
    ] = None
    available_from: date | None = None
    weekly_hours: Annotated[int | None, Field(ge=1, le=80)] = None
    days: list[Literal["mon", "tue", "wed", "thu", "fri", "sat", "sun"]] = []
    note: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=300)
    ] = None


class ResumeSettings(APIModel):
    template: Literal["modern", "classic", "creative"] = "modern"
    color: Literal["blue", "teal", "green", "orange", "rose", "slate"] = "blue"
    font: Literal["sans", "serif", "mono"] = "sans"
    summary: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=1200)
    ] = None
    sections: list[
        Literal[
            "summary",
            "education",
            "certificate",
            "experience",
            "skills",
            "languages",
            "honor",
            "project",
            "links",
        ]
    ] = list(RESUME_SECTIONS)
    show_phone: bool = True
    show_email: bool = True
    show_address: bool = False


class CareerBasicsIn(APIModel):
    """35-1 Basic information. Date of birth and gender are required (Saqib, 7 Dec) but stay private."""

    headline: OptShort = None
    bio: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=1500)
    ] = None
    date_of_birth: date
    gender: Literal["male", "female", "other", "prefer_not"]
    phone: OptionalPhone = None
    country: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=56)
    ] = "Pakistan"
    province: Place = None
    district: Place = None
    city: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)
    ]
    address: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=200)
    ] = None
    employment_status: (
        Literal["employed", "unemployed", "student", "freelancer"] | None
    ) = None

    @field_validator("date_of_birth")
    @classmethod
    def _age(cls, v: date) -> date:
        from app.core.clock import today_local

        today = today_local()
        age = today.year - v.year - ((today.month, today.day) < (v.month, v.day))
        if age < 16:
            raise ValueError("You must be at least 16 years old (#53)")
        if age > 100:
            raise ValueError("Check the date of birth")
        return v


class CareerSettingsIn(APIModel):
    """Partial: skills, languages, links, freelance, resume settings, privacy and status."""

    username: Annotated[
        str | None,
        StringConstraints(strip_whitespace=True, to_lower=True, max_length=30),
    ] = None
    work_status: (
        Literal["open_to_work", "hiring", "freelance", "not_looking"] | None
    ) = None
    skills: Annotated[list[SkillItem], Field(max_length=40)] | None = None
    languages: Annotated[list[LanguageItem], Field(max_length=10)] | None = None
    extra_links: Annotated[list[LinkItem], Field(max_length=8)] | None = None
    freelance: FreelanceInfo | None = None
    resume_settings: ResumeSettings | None = None
    is_public: bool | None = None
    show_in_directory: bool | None = None
    avatar_id: uuid.UUID | None = None
    cv_id: uuid.UUID | None = None
    clear_avatar: bool = False
    clear_cv: bool = False

    @field_validator("username")
    @classmethod
    def _username(cls, v: str | None) -> str | None:
        import re

        if v is None or v == "":
            return None
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]{2,29}", v):
            raise ValueError("Use 3-30 letters, numbers or hyphens (e.g. saqib-khan)")
        return v


class Completeness(APIModel):
    percent: int
    missing: list[str]


class CareerOut(APIModel):
    """The member's own full profile (private view)."""

    user_id: uuid.UUID
    full_name: str
    email: str
    role: Role
    username: str | None
    headline: str | None
    bio: str | None
    date_of_birth: date | None
    gender: str | None
    phone: str | None
    whatsapp: str | None
    country: str
    province: str | None
    district: str | None
    city: str
    address: str | None
    institution: str | None
    fields: list[FieldKey]
    employment_status: str | None
    work_status: str
    skills: list[dict[str, Any]]
    languages: list[dict[str, Any]]
    extra_links: list[dict[str, Any]]
    linkedin_url: str | None
    github_url: str | None
    portfolio_url: str | None
    other_url: str | None
    freelance: dict[str, Any]
    resume_settings: dict[str, Any]
    is_public: bool
    show_in_directory: bool
    avatar_id: uuid.UUID | None
    cv_id: uuid.UUID | None
    verified: bool
    entries: list[EntryOut]
    completeness: Completeness
    views_7d: int
    endorsements: dict[str, int]


class PersonCard(APIModel):
    """What the directory / Find Talent shows (#11, #25). Never phone, email, WhatsApp, birth date or address."""

    username: str
    full_name: str
    role: Role
    headline: str | None
    city: str
    institution: str | None
    fields: list[FieldKey]
    work_status: str
    skills: list[str]
    avatar_id: uuid.UUID | None
    verified: bool


class RecommendationOut(APIModel):
    id: uuid.UUID
    author_name: str
    author_username: str | None
    relation: str
    body: str
    status: str
    created_at: datetime


class PublicProfileOut(PersonCard):
    user_id: uuid.UUID
    bio: str | None
    country: str
    linkedin_url: str | None
    github_url: str | None
    portfolio_url: str | None
    other_url: str | None
    extra_links: list[dict[str, Any]]
    languages: list[dict[str, Any]]
    skill_levels: list[dict[str, Any]]
    freelance: dict[str, Any] | None
    entries: list[EntryOut]
    endorsements: dict[str, int]
    my_endorsements: list[str]
    recommendations: list[RecommendationOut]
    badges: list[str] = []
    is_me: bool


class RecommendationIn(APIModel):
    relation: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)
    ]
    body: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=20, max_length=1500)
    ]


class RecommendationStatusIn(APIModel):
    status: Literal["approved", "hidden"]


class UploadOut(APIModel):
    id: uuid.UUID
    kind: str
    is_public: bool
    content_type: str
    size_bytes: int
    original_name: str
    created_at: datetime


class UniversityCount(APIModel):
    name: str
    members: int


class SpotlightOut(APIModel):
    person: PersonCard
    note: str | None


class AdminMemberFlagIn(APIModel):
    value: bool
    note: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=300)
    ] = None
