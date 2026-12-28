import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, model_validator

from app.schemas.common import APIModel

MIN_QUESTIONS = 10  # decided 7 Dec (#43): 10 to 50 questions per test
MAX_QUESTIONS = 50

Opt = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


class QuestionIn(APIModel):
    q: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=1000)]
    options: Annotated[list[Opt], Field(min_length=4, max_length=4)]
    answer: Annotated[int, Field(ge=0, le=3)]
    explanation: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=600)] = None

    @model_validator(mode="after")
    def _distinct(self) -> "QuestionIn":
        if len({o.lower() for o in self.options}) < 4:
            raise ValueError("The 4 options must be different")
        return self


class TestIn(APIModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=120)]
    skill: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    level: Literal["beginner", "intermediate", "advanced"]
    description: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=1000)] = None
    time_limit_min: Annotated[int, Field(ge=5, le=120)]
    pass_mark: Annotated[int, Field(ge=40, le=100)] = 70
    questions: Annotated[list[QuestionIn], Field(min_length=MIN_QUESTIONS, max_length=MAX_QUESTIONS)]


class TestSummary(APIModel):
    id: uuid.UUID
    title: str
    skill: str
    level: str
    creator_label: str
    creator_kind: str
    time_limit_min: int
    pass_mark: int
    question_count: int
    description: str | None = None


class TestDetail(TestSummary):
    my_best: int | None = None
    passed: bool = False
    retake_after: datetime | None = None
    open_attempt_id: uuid.UUID | None = None


class OwnTestOut(TestSummary):
    status: str
    reject_reason: str | None
    questions: list[dict[str, object]]
    created_at: datetime
    attempts: int = 0
    pass_rate: int | None = None


class AttemptQuestion(APIModel):
    index: int
    q: str
    options: list[str]


class AttemptOut(APIModel):
    id: uuid.UUID
    test_id: uuid.UUID
    title: str
    deadline_at: datetime
    questions: list[AttemptQuestion]


class SubmitIn(APIModel):
    answers: Annotated[list[int | None], Field(max_length=MAX_QUESTIONS)]


class ResultOut(APIModel):
    attempt_id: uuid.UUID
    test_id: uuid.UUID
    title: str
    skill: str
    score: int
    passed: bool
    correct: int
    total: int
    pass_mark: int
    late: bool
    submitted_at: datetime


class ReviewIn(APIModel):
    action: Literal["approve", "reject"]
    reason: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None

    @model_validator(mode="after")
    def _reason(self) -> "ReviewIn":
        if self.action == "reject" and not self.reason:
            raise ValueError("Give a reason so the creator can fix the test")
        return self
