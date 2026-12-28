import uuid
from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import Field, StringConstraints, model_validator

from app.models.enums import FieldKey
from app.schemas.common import APIModel, OptionalUrl
from app.schemas.inbox import PersonRef

PostKind = Literal["question", "discussion", "showcase", "teamup", "review", "story", "feedback"]
Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]


class PostIn(APIModel):
    kind: PostKind
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=200)]
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=10000)]
    field: FieldKey | None = None
    tags: Annotated[list[Tag], Field(max_length=8)] = []
    link_url: OptionalUrl = None
    image_id: uuid.UUID | None = None
    group_id: uuid.UUID | None = None
    # showcase: tech_stack; teamup: skills_needed, team_size; review: company_id, rating, role, internship;
    # story: consent (the person agreed to share it).
    tech_stack: Annotated[list[Tag], Field(max_length=15)] = []
    skills_needed: Annotated[list[Tag], Field(max_length=15)] = []
    company_id: uuid.UUID | None = None
    rating: Annotated[int | None, Field(ge=1, le=5)] = None
    role: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=80)] = None
    consent: bool = False

    @model_validator(mode="after")
    def _kind_rules(self) -> "PostIn":
        if self.kind == "review" and (self.company_id is None or self.rating is None):
            raise ValueError("Choose the company and a rating")
        if self.kind == "story" and not self.consent:
            raise ValueError("Confirm the person agreed to share this story")
        if self.kind == "teamup" and not self.skills_needed:
            raise ValueError("List the skills you need")
        return self


class PostUpdate(APIModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=200)]
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=10000)]
    tags: Annotated[list[Tag], Field(max_length=8)] = []
    link_url: OptionalUrl = None


class PostOut(APIModel):
    id: uuid.UUID
    kind: str
    title: str
    body: str
    field: str | None
    tags: list[str]
    link_url: str | None
    image_id: uuid.UUID | None
    group_id: uuid.UUID | None
    extra: dict[str, Any]
    status: str
    accepted_comment_id: uuid.UUID | None
    score: int
    comment_count: int
    created_at: datetime
    author: PersonRef
    my_vote: bool = False
    company_name: str | None = None
    my_request: str | None = None


class CommentIn(APIModel):
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]


class CommentOut(APIModel):
    id: uuid.UUID
    body: str
    score: int
    created_at: datetime
    author: PersonRef
    my_vote: bool = False
    accepted: bool = False


class PostDetail(PostOut):
    comments: list[CommentOut]
    requests: list[dict[str, Any]] = []


class ReportIn(APIModel):
    reason: Literal["spam", "abuse", "wrong_info", "scam", "other"]
    details: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=1000)] = None


class JoinRequestIn(APIModel):
    message: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=1000)] = None


class DecideIn(APIModel):
    status: Literal["accepted", "declined"]


class ModerateIn(APIModel):
    status: Literal["published", "hidden", "closed"]


# ---- groups ----
class GroupIn(APIModel):
    kind: Literal["study", "chapter", "circle"]
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=120)]
    slug: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, pattern=r"^[a-z0-9][a-z0-9-]{2,59}$")]
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=3000)]
    city: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=80)] = None
    topic: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=80)] = None
    meet_link: OptionalUrl = None
    schedule: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=200)] = None
    is_private: bool = False
    requires_approval: bool = False
    lead_id: uuid.UUID | None = None


class GroupOut(APIModel):
    id: uuid.UUID
    kind: str
    name: str
    slug: str
    description: str
    city: str | None
    topic: str | None
    schedule: str | None
    is_private: bool
    requires_approval: bool
    status: str
    members: int
    lead: PersonRef | None
    my_status: str | None = None
    meet_link: str | None = None
    can_manage: bool = False


class GroupMemberOut(APIModel):
    person: PersonRef
    status: str
    role: str
    message: str | None
    created_at: datetime


# ---- polls ----
class PollIn(APIModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=200)]
    options: Annotated[list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]], Field(min_length=2, max_length=6)]
    closes_at: datetime | None = None


class PollOut(APIModel):
    id: uuid.UUID
    question: str
    options: list[str]
    counts: list[int]
    total: int
    my_vote: int | None
    closes_at: datetime | None
    is_active: bool
    created_at: datetime


# ---- points, invites, ambassadors, mentors ----
class LeaderRow(APIModel):
    rank: int
    person: PersonRef
    points: int


class LeaderboardOut(APIModel):
    month: str
    rows: list[LeaderRow]
    my_points: int | None = None
    my_total: int | None = None


class InviteOut(APIModel):
    code: str
    joined: int
    qualified: int


class AmbassadorApplyIn(APIModel):
    university: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=150)]
    motivation: Annotated[str, StringConstraints(strip_whitespace=True, min_length=30, max_length=2000)]


class AmbassadorOut(APIModel):
    person: PersonRef
    university: str
    status: str
    motivation: str | None = None
    referrals: int = 0
    created_at: datetime


class TaskIn(APIModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]
    details: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=2000)] = None
    due_date: date | None = None


class TaskOut(APIModel):
    id: uuid.UUID
    title: str
    details: str | None
    due_date: date | None
    done: bool = False
    done_count: int = 0


class AmbassadorDashboard(APIModel):
    status: str | None
    university: str | None
    invite_code: str
    joined: int
    joined_this_month: int
    university_members: int
    rank: int | None
    tasks: list[TaskOut]


class MentorIn(APIModel):
    fields: Annotated[list[FieldKey], Field(min_length=1, max_length=5)]
    experience: Annotated[str, StringConstraints(strip_whitespace=True, min_length=30, max_length=2000)]
    availability: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)]


class MentorOut(APIModel):
    person: PersonRef
    headline: str | None
    fields: list[str]
    experience: str
    availability: str
    status: str


class MentorshipIn(APIModel):
    topic: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=150)]
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=1500)]
    proposed_time: datetime | None = None


class MentorshipOut(APIModel):
    id: uuid.UUID
    mentor: PersonRef
    student: PersonRef
    topic: str
    message: str
    proposed_time: datetime | None
    status: str
    response: str | None
    created_at: datetime


class MentorshipDecideIn(APIModel):
    status: Literal["accepted", "declined", "done"]
    response: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=1000)] = None


class ContentReportOut(APIModel):
    id: uuid.UUID
    target_kind: str
    target_id: uuid.UUID
    reason: str
    details: str | None
    status: str
    created_at: datetime
    reporter: PersonRef
    preview: str
    link: str | None


class ReportActionIn(APIModel):
    status: Literal["dismissed", "action_taken"]
    hide: bool = False
