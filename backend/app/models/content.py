"""Content managed by admins: blog (#14), resources (#77), project ideas (#79), open-source board (#80),
tech news digest (#82), partners (#39), FAQ (#106); roadmaps with progress (#75); site texts and
maintenance mode (#106, #111)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, Text, UniqueConstraint, Uuid, text
from sqlalchemy.dialects.postgresql import ARRAY, CITEXT, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey

CONTENT_KINDS = ("blog", "resource", "project_idea", "open_source", "news", "partner", "faq")


class ContentItem(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "content_items"

    kind: Mapped[str] = mapped_column(String(15), nullable=False)
    slug: Mapped[str] = mapped_column(CITEXT(), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    summary: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Simple markdown (headings, lists, bold, links, code).
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    field: Mapped[str | None] = mapped_column(String(40), nullable=True)
    level: Mapped[str | None] = mapped_column(String(15), nullable=True)
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list, server_default=text("'{}'::text[]"))
    image_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True)
    # open_source: repo, language, good_first_issue_url; resource: format (course, pdf, tool, video), free.
    extra: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb"))
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="draft", server_default="draft")
    sort: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default=text("0"))
    author_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    __table_args__ = (
        UniqueConstraint("kind", "slug", name="uq_content_items_kind_slug"),
        CheckConstraint(
            "kind IN ('blog','resource','project_idea','open_source','news','partner','faq')", name="kind_known"
        ),
        CheckConstraint("status IN ('draft','published')", name="status_known"),
        CheckConstraint("slug ~ '^[a-z0-9][a-z0-9-]{1,119}$'", name="slug_format"),
        Index("ix_content_items_kind_status_published", "kind", "status", text("published_at DESC")),
    )


class Roadmap(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "roadmaps"

    slug: Mapped[str] = mapped_column(CITEXT(), nullable=False, unique=True)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    field: Mapped[str | None] = mapped_column(String(40), nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    # [{"title": "HTML & CSS", "description": "...", "links": [{"label": "...", "url": "..."}]}]
    steps: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="draft", server_default="draft")
    sort: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default=text("0"))

    __table_args__ = (CheckConstraint("status IN ('draft','published')", name="status_known"),)


class RoadmapProgress(Base):
    __tablename__ = "roadmap_progress"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    roadmap_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("roadmaps.id", ondelete="CASCADE"), primary_key=True)
    done: Mapped[list[int]] = mapped_column(ARRAY(Integer), nullable=False, default=list, server_default=text("'{}'::integer[]"))
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))


class SiteSetting(Base):
    """Key/value texts admins edit without code (#106) and maintenance mode (#111)."""

    __tablename__ = "site_settings"

    key: Mapped[str] = mapped_column(String(60), primary_key=True)
    value: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))
