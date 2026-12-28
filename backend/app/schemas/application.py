"""#65 my applications, applicants list for companies, #102 shortlist, #103 candidate notes."""

import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import StringConstraints, model_validator

from app.schemas.common import APIModel
from app.schemas.inbox import PersonRef

AppStatus = Literal["applied", "test_taken", "shortlisted", "interview", "offer", "selected", "rejected", "withdrawn"]


class ApplyIn(APIModel):
    message: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=2000)] = None
    share_cv: bool = True


class ApplicationOut(APIModel):
    id: uuid.UUID
    opportunity_id: uuid.UUID
    title: str
    company_name: str
    opportunity_status: str
    apply_link: str
    status: str
    test_score: int | None
    interview: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime


class InterviewIn(APIModel):
    at: datetime
    mode: Literal["online", "office"]
    place_or_link: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)]
    note: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None


class ApplicantStatusIn(APIModel):
    status: Literal["shortlisted", "interview", "offer", "selected", "rejected"]
    interview: InterviewIn | None = None

    @model_validator(mode="after")
    def _needs_interview(self) -> "ApplicantStatusIn":
        if self.status == "interview" and self.interview is None:
            raise ValueError("Add the interview date, time and place or link")
        return self


class ApplicantOut(APIModel):
    id: uuid.UUID
    person: PersonRef
    headline: str | None
    city: str | None
    skills: list[str]
    message: str | None
    cv_id: uuid.UUID | None
    status: str
    test_score: int | None
    interview: dict[str, Any] | None
    created_at: datetime
    shortlisted: bool
    notes: int


class NoteIn(APIModel):
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class NoteOut(APIModel):
    id: uuid.UUID
    body: str
    author_name: str | None
    created_at: datetime


class ShortlistItem(APIModel):
    person: PersonRef
    headline: str | None
    city: str | None
    skills: list[str]
    created_at: datetime
