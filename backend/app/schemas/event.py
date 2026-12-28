import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, model_validator

from app.models.enums import FieldKey
from app.schemas.common import APIModel, OptionalUrl
from app.schemas.inbox import PersonRef

EventKind = Literal["session", "workshop", "webinar", "hackathon", "meetup"]


class EventIn(APIModel):
    slug: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, pattern=r"^[a-z0-9][a-z0-9-]{2,79}$")]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=150)]
    kind: EventKind
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=10000)]
    starts_at: datetime
    ends_at: datetime
    location: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
    city: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=80)] = None
    online_link: OptionalUrl = None
    cover_id: uuid.UUID | None = None
    capacity: Annotated[int | None, Field(ge=1, le=100000)] = None
    status: Literal["draft", "published", "cancelled"] = "draft"
    recording_url: OptionalUrl = None
    volunteers_needed: bool = False
    certificates_enabled: bool = True
    # Fix List 2 #27: events by others shown on the map (organizer and their own page) and the field.
    organizer: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=120)] = None
    external_url: OptionalUrl = None
    field: FieldKey | None = None

    @model_validator(mode="after")
    def _order(self) -> "EventIn":
        if self.ends_at < self.starts_at:
            raise ValueError("The event must end after it starts")
        return self


class MyRegistration(APIModel):
    role: str
    status: str
    checkin_code: str
    checked_in_at: datetime | None
    certificate_code: str | None


class EventOut(APIModel):
    id: uuid.UUID
    slug: str
    title: str
    kind: str
    description: str
    starts_at: datetime
    ends_at: datetime
    location: str
    city: str | None
    cover_id: uuid.UUID | None
    capacity: int | None
    status: str
    recording_url: str | None
    volunteers_needed: bool
    certificates_enabled: bool
    gallery_ids: list[uuid.UUID]
    results_published: bool
    registered: int
    is_full: bool
    online_link: str | None = None
    me: MyRegistration | None = None
    is_judge: bool = False
    organizer: str | None = None
    external_url: str | None = None
    field: str | None = None


class RegisterIn(APIModel):
    role: Literal["attendee", "volunteer"] = "attendee"
    note: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None


class RegistrationOut(APIModel):
    id: uuid.UUID
    person: PersonRef
    email: str
    role: str
    status: str
    checkin_code: str
    checked_in_at: datetime | None
    note: str | None
    created_at: datetime


class CheckinIn(APIModel):
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=4, max_length=16)]


class CheckinOut(APIModel):
    ok: bool
    name: str
    role: str
    already: bool


class CertificateOut(APIModel):
    """#76 event certificates and (Fix List 2 #24) internship certificates share one code and verify page."""

    code: str
    name: str
    event_title: str
    event_kind: str
    event_date: datetime
    role: str
    issued_at: datetime
    kind: Literal["event", "internship"] = "event"
    # Internship certificates only.
    company_name: str | None = None
    company_slug: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    note: str | None = None
    signed_by: str | None = None
    revoked: bool = False


class GalleryIn(APIModel):
    gallery_ids: Annotated[list[uuid.UUID], Field(max_length=60)]


class TeamIn(APIModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]


class SubmissionIn(APIModel):
    project_title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=150)]
    project_description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=5000)]
    repo_url: OptionalUrl = None
    demo_url: OptionalUrl = None


class ScoreIn(APIModel):
    score: Annotated[int, Field(ge=0, le=100)]
    comment: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=1000)] = None


class TeamOut(APIModel):
    id: uuid.UUID
    name: str
    leader: PersonRef
    members: list[PersonRef]
    join_code: str | None = None
    project_title: str | None
    project_description: str | None
    repo_url: str | None
    demo_url: str | None
    submitted_at: datetime | None
    average: float | None = None
    rank: int | None = None
    my_score: int | None = None


class JudgeIn(APIModel):
    email: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=254)]
