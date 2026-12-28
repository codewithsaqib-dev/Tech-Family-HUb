"""#65 application tracker + applicants list for companies, #102 shortlist, #103 notes, #68 saved searches."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Integer, String, Text, UniqueConstraint, Uuid, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey

APPLICATION_STATUSES = ("applied", "test_taken", "shortlisted", "interview", "offer", "selected", "rejected", "withdrawn")


class Application(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "applications"

    opportunity_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    status: Mapped[str] = mapped_column(String(15), nullable=False, default="applied", server_default="applied")
    # Optional cover note from the applicant, and the CV they chose to share.
    message: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    cv_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True)
    test_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Interview invite: at, mode (online/office), place_or_link, note.
    interview: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    status_changed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    __table_args__ = (
        UniqueConstraint("opportunity_id", "user_id", name="uq_applications_opportunity_user"),
        CheckConstraint(
            "status IN ('applied','test_taken','shortlisted','interview','offer','selected','rejected','withdrawn')",
            name="status_known",
        ),
        Index("ix_applications_user_id_created_at", "user_id", text("created_at DESC")),
        Index("ix_applications_opportunity_id_status", "opportunity_id", "status"),
    )


class TalentShortlist(Base):
    """#102: a company saves candidates from Find Talent."""

    __tablename__ = "talent_shortlist"

    company_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    candidate_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))


class CandidateNote(UUIDPrimaryKey, Timestamps, Base):
    """#103: private notes about a candidate, visible only to that company (all its recruiters)."""

    __tablename__ = "candidate_notes"

    company_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    candidate_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    author_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    body: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        CheckConstraint("char_length(body) BETWEEN 1 AND 2000", name="body_length"),
        Index("ix_candidate_notes_company_candidate", "company_id", "candidate_id"),
    )


class SavedSearch(UUIDPrimaryKey, Timestamps, Base):
    """#68: a saved job filter; with notify on, the member gets a bell notification for matching new jobs."""

    __tablename__ = "saved_searches"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    # q, type, field, remote, work_mode, city, abroad
    query: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    notify: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=text("true"))

    __table_args__ = (Index("ix_saved_searches_notify", "notify"),)


