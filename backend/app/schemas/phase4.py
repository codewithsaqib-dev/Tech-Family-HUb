"""Fix List 2 new features: scam checker (#21), CV review (#22), interview experiences (#23), internship
certificates (#24), university leaderboard (#25), daily streak (#26) and the events map (#27)."""

import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, model_validator

from app.schemas.common import APIModel, OptionalUrl
from app.schemas.inbox import PersonRef

Txt = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]


# ---------------- #21 job scam checker ----------------
class ScamCheckIn(APIModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, max_length=6000)] = ""
    link: OptionalUrl = None

    @model_validator(mode="after")
    def _something(self) -> "ScamCheckIn":
        if len(self.text) < 15 and not self.link:
            raise ValueError("Paste the job message (at least a line or two) or its link")
        return self


class ScamSign(APIModel):
    level: Literal["high", "medium", "low"]
    title: str
    detail: str


class ScamCheckOut(APIModel):
    verdict: Literal["risky", "careful", "clean"]
    headline: str
    signs: list[ScamSign]
    advice: list[str]
    disclaimer: str


class ScamReportIn(ScamCheckIn):
    note: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None


# ---------------- #22 CV review ----------------
class CvTip(APIModel):
    level: Literal["fix", "improve", "good"]
    area: str
    text: str


class CvReviewOut(APIModel):
    source: Literal["profile", "file"]
    score: int
    words: int
    tips: list[CvTip]
    # The profile strength checklist (#23), so the advice matches the bar.
    profile_missing: list[str] = []


# ---------------- #23 interview experiences ----------------
class InterviewIn(APIModel):
    company_name: Txt
    company_id: uuid.UUID | None = None
    role: Txt
    city: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=80)] = None
    rounds: Annotated[int, Field(ge=1, le=15)]
    questions: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=4000)]
    experience: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=4000)]
    duration: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=60)] = None
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    result: Literal["offer", "no_offer", "waiting", "declined"]
    interview_month: date | None = None
    anonymous: bool = False
    agree: Literal[True]


class InterviewOut(APIModel):
    id: uuid.UUID
    company_name: str
    company_id: uuid.UUID | None
    company_slug: str | None = None
    role: str
    city: str | None
    rounds: int
    questions: str
    experience: str
    duration: str | None
    difficulty: str
    result: str
    interview_month: date | None
    anonymous: bool
    author: PersonRef | None
    status: str
    reject_reason: str | None = None
    created_at: datetime
    is_mine: bool = False


class InterviewModerateIn(APIModel):
    action: Literal["publish", "reject"]
    reason: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=300)] = None


# ---------------- #24 internship certificates ----------------
class InternshipCertIn(APIModel):
    intern_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
    # The intern's email on the site (optional): links the certificate to their profile.
    intern_email: Annotated[str | None, StringConstraints(strip_whitespace=True, to_lower=True, max_length=254)] = None
    application_id: uuid.UUID | None = None
    role: Txt
    start_date: date
    end_date: date
    note: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=300)] = None
    signed_by: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]

    @model_validator(mode="after")
    def _dates(self) -> "InternshipCertIn":
        if self.end_date < self.start_date:
            raise ValueError("The end date must be after the start date")
        return self


class InternshipCertOut(APIModel):
    id: uuid.UUID
    code: str
    company_name: str
    intern_name: str
    intern_id: uuid.UUID | None
    role: str
    start_date: date
    end_date: date
    note: str | None
    signed_by: str
    created_at: datetime
    revoked_at: datetime | None


# ---------------- #25 university leaderboard ----------------
class UniversityRow(APIModel):
    rank: int
    university: str
    members: int
    profiles_completed: int
    tests_passed: int
    projects: int
    events_attended: int
    score: int


class UniversityBoardOut(APIModel):
    min_members: int
    rows: list[UniversityRow]


# ---------------- #26 daily streak ----------------
class StreakBadge(APIModel):
    key: str
    label: str
    days: int
    earned: bool


class StreakOut(APIModel):
    current: int
    best: int
    today_done: bool
    active_days_30: int
    points_total: int
    last_7: list[bool]
    badges: list[StreakBadge]
    how: list[str]


# ---------------- #27 events map ----------------
class EventPin(APIModel):
    slug: str
    title: str
    kind: str
    city: str
    starts_at: datetime
    field: str | None
    organizer: str | None
    is_ours: bool
    external_url: str | None
