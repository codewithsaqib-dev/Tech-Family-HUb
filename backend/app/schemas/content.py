import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import Field, StringConstraints

from app.schemas.common import APIModel, HttpUrlStr, OptionalUrl

ContentKind = Literal["blog", "resource", "project_idea", "open_source", "news", "partner", "faq"]
Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]


class ContentIn(APIModel):
    kind: ContentKind
    slug: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, pattern=r"^[a-z0-9][a-z0-9-]{1,119}$")]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
    summary: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None
    body: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=50000)] = None
    url: OptionalUrl = None
    field: Annotated[str | None, StringConstraints(max_length=40)] = None
    level: Literal["beginner", "intermediate", "advanced"] | None = None
    tags: Annotated[list[Tag], Field(max_length=10)] = []
    image_id: uuid.UUID | None = None
    extra: dict[str, Any] = {}
    status: Literal["draft", "published"] = "draft"
    sort: int = 0


class ContentOut(APIModel):
    id: uuid.UUID
    kind: str
    slug: str
    title: str
    summary: str | None
    body: str | None
    url: str | None
    field: str | None
    level: str | None
    tags: list[str]
    image_id: uuid.UUID | None
    extra: dict[str, Any]
    status: str
    sort: int
    published_at: datetime | None
    updated_at: datetime
    author_name: str | None = None


class StepLink(APIModel):
    label: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    url: HttpUrlStr


class RoadmapStep(APIModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=150)]
    description: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=2000)] = None
    links: Annotated[list[StepLink], Field(max_length=8)] = []


class RoadmapIn(APIModel):
    slug: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, pattern=r"^[a-z0-9][a-z0-9-]{1,79}$")]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=150)]
    field: Annotated[str | None, StringConstraints(max_length=40)] = None
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=3000)]
    steps: Annotated[list[RoadmapStep], Field(min_length=1, max_length=40)]
    status: Literal["draft", "published"] = "draft"
    sort: int = 0


class RoadmapOut(APIModel):
    id: uuid.UUID
    slug: str
    title: str
    field: str | None
    description: str
    steps: list[dict[str, Any]]
    status: str
    sort: int
    done: list[int] = []
    learners: int = 0


class ProgressIn(APIModel):
    done: Annotated[list[int], Field(max_length=40)]


class SiteSettingIn(APIModel):
    value: dict[str, Any]
