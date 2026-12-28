"""#35 Career Profile: education, certificates, experience, honors and projects, plus profile views,
skill endorsements and recommendations (#56, #58, #59)."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    Date,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey

ENTRY_KINDS = ("education", "certificate", "experience", "honor", "project")


class ProfileEntry(UUIDPrimaryKey, Timestamps, Base):
    """One row per education / certificate / job / honor / project. The details are JSONB, checked by
    the Pydantic schema for that kind (schemas/career.py), so each section can grow without a migration."""

    __tablename__ = "profile_entries"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    data: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    # Degree, certificate or other proof (private upload).
    file_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True
    )
    sort: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default=text("0")
    )

    __table_args__ = (
        CheckConstraint(
            "kind IN ('education','certificate','experience','honor','project')",
            name="kind_known",
        ),
        # INDEX: one member's entries of one kind, in their order.
        Index("ix_profile_entries_user_id_kind_sort", "user_id", "kind", "sort"),
    )


class ProfileView(Base):
    """#56: one row per viewer per day; the owner sees a count, never the names."""

    __tablename__ = "profile_views"

    profile_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    # A logged-in viewer's id, or a hash of the visitor's IP address.
    viewer_key: Mapped[str] = mapped_column(String(64), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)


class Endorsement(Base):
    """#58: "React, endorsed by 12 people"."""

    __tablename__ = "endorsements"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    skill: Mapped[str] = mapped_column(String(60), primary_key=True)
    endorser_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(
        UTCDateTime, nullable=False, server_default=text("now()")
    )


class Recommendation(UUIDPrimaryKey, Timestamps, Base):
    """#59: written by a teacher, colleague or client; shown only after the member approves it."""

    __tablename__ = "recommendations"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    relation: Mapped[str] = mapped_column(String(80), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(10), nullable=False, default="pending", server_default="pending"
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending','approved','hidden')", name="status_known"
        ),
        CheckConstraint("char_length(body) BETWEEN 20 AND 1500", name="body_length"),
        Index("ix_recommendations_user_id_status", "user_id", "status"),
    )
