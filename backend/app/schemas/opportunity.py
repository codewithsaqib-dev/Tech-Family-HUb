import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    Field,
    EmailStr,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.core.clock import today_local
from app.models.enums import (
    FieldKey,
    OpportunityStatus,
    OpportunityType,
    ReportReason,
    ReportStatus,
)
from app.schemas.common import (
    EMAIL_RE,
    APIModel,
    Honeypot,
    Name,
    OptionalPhone,
    _check_http_url,
)
from app.schemas.user import UserSummary


def _url_or_email(v: str) -> str:
    if EMAIL_RE.match(v):
        return v
    try:
        return _check_http_url(v)
    except ValueError as exc:
        raise ValueError(
            "Enter a link starting with https:// or an email address"
        ) from exc


class OpportunityCreate(APIModel):
    company_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)
    ]
    contact_person: Name
    contact_email: Annotated[
        EmailStr, StringConstraints(strip_whitespace=True, max_length=254)
    ]
    contact_phone: OptionalPhone = None
    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=3, max_length=120)
    ]
    type: OpportunityType
    field: FieldKey
    location: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)
    ]
    is_remote: bool = False
    apply_link: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=3, max_length=300),
        AfterValidator(_url_or_email),
    ]
    deadline: date | None = None
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=20, max_length=5000)
    ]
    website: Honeypot = ""
    # ---- Phase 3 ----
    work_mode: Literal["onsite", "remote", "hybrid"] = "onsite"
    salary_min: Annotated[int | None, Field(ge=0, le=10_000_000)] = None
    salary_max: Annotated[int | None, Field(ge=0, le=10_000_000)] = None
    salary_negotiable: bool = False
    hiring_process: Literal["none", "test", "interview", "test_and_interview"] = "none"
    interview_mode: Literal["online", "office"] | None = None
    test_id: uuid.UUID | None = None
    is_abroad: bool = False
    # Fix List 2 #15: who the company wants for this job.
    level: Literal["intern", "beginner", "intermediate", "expert"] | None = None
    # #73: post anyway after the "looks like a duplicate" warning.
    confirm_duplicate: bool = False

    @field_validator("deadline")
    @classmethod
    def _not_past(cls, v: date | None) -> date | None:
        if v is not None and v < today_local():
            raise ValueError("Deadline cannot be in the past")
        return v

    @model_validator(mode="after")
    def _remote_from_location(self) -> "OpportunityCreate":
        # Same rule as the frontend: "Remote" anywhere in the location means remote.
        if "remote" in self.location.lower() and self.work_mode == "onsite":
            self.work_mode = "remote"
        if self.is_remote and self.work_mode == "onsite":
            self.work_mode = "remote"
        self.is_remote = self.work_mode == "remote"
        if self.salary_min is not None and self.salary_max is not None and self.salary_min > self.salary_max:
            raise ValueError("The lowest salary must be less than the highest")
        if self.hiring_process in ("test", "test_and_interview") and self.test_id is None:
            raise ValueError("Choose the test applicants must take")
        if self.hiring_process in ("none", "interview"):
            self.test_id = None
        if self.hiring_process in ("none", "test"):
            self.interview_mode = None
        return self


class OpportunityUpdate(OpportunityCreate):
    """A company edits its own post (#22). Same rules as creating; the post goes back for review."""


class OpportunityOut(APIModel):
    id: uuid.UUID
    title: str
    company_name: str
    type: OpportunityType
    field: FieldKey
    location: str
    is_remote: bool
    description: str
    apply_link: str
    deadline: date | None
    created_at: datetime
    is_saved: bool = False
    # ---- Phase 3 ----
    work_mode: str = "onsite"
    salary_min: int | None = None
    salary_max: int | None = None
    salary_currency: str = "PKR"
    salary_negotiable: bool = False
    hiring_process: str = "none"
    interview_mode: str | None = None
    test_id: uuid.UUID | None = None
    is_abroad: bool = False
    level: str | None = None
    pinned_at: datetime | None = None
    company_id: uuid.UUID | None = None
    company_slug: str | None = None
    company_logo_id: uuid.UUID | None = None
    has_applied: bool = False


class OwnedOpportunityOut(OpportunityOut):
    status: OpportunityStatus
    reject_reason: str | None
    contact_person: str
    contact_email: str
    contact_phone: str | None
    updated_at: datetime
    # #15 company analytics (filled on the company's own list).
    apply_clicks: int = 0
    saves: int = 0


class AdminOpportunityOut(OwnedOpportunityOut):
    posted_by: UserSummary
    flag_reason: str | None
    open_reports: int = 0


class SitemapItemOut(APIModel):
    id: uuid.UUID
    updated_at: datetime


class ReportIn(APIModel):
    reason: ReportReason
    details: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=1000)
    ] = None

    @model_validator(mode="after")
    def _details_for_other(self) -> "ReportIn":
        if self.reason == ReportReason.OTHER and (
            not self.details or len(self.details) < 5
        ):
            raise ValueError("Tell us briefly what is wrong (5+ characters)")
        return self


class ReportOut(APIModel):
    id: uuid.UUID
    reason: ReportReason
    details: str | None
    status: ReportStatus
    created_at: datetime


class AdminReportOut(ReportOut):
    opportunity: OwnedOpportunityOut
    reporter: UserSummary
    poster: UserSummary
    reports_for_job: int


class AdminReportActionIn(APIModel):
    # dismiss: report was wrong. remove_job: reject the job. block_poster: reject the job and suspend the poster.
    action: Literal["dismiss", "remove_job", "block_poster"]


class SavedItemOut(APIModel):
    opportunity: OpportunityOut
    saved_at: datetime


class ApplicationItemOut(APIModel):
    opportunity: OpportunityOut
    clicked_at: datetime


class AdminReviewIn(APIModel):
    action: Literal["approve", "reject"]
    reason: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=500)
    ] = None

    @model_validator(mode="after")
    def _reason_for_reject(self) -> "AdminReviewIn":
        if self.action == "reject" and (not self.reason or len(self.reason) < 5):
            raise ValueError("Give a short reason (5+ characters) when rejecting")
        return self


class CityCount(APIModel):
    city: str
    jobs: int


class SavedSearchQuery(APIModel):
    q: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=100)] = None
    type: OpportunityType | None = None
    field: FieldKey | None = None
    work_mode: Literal["onsite", "remote", "hybrid"] | None = None
    city: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=80)] = None
    abroad: bool | None = None


class SavedSearchIn(APIModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    query: SavedSearchQuery
    notify: bool = True


class SavedSearchOut(APIModel):
    id: uuid.UUID
    name: str
    query: dict[str, object]
    notify: bool
    created_at: datetime
