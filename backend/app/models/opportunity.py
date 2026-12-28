from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    Integer,
    CheckConstraint,
    Computed,
    Date,
    ForeignKey,
    Index,
    String,
    Text,
    Uuid,
    false,
    text,
)
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.orm import Mapped, deferred, mapped_column, relationship

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey, pg_enum
from app.models.enums import FieldKey, OpportunityStatus, OpportunityType

if TYPE_CHECKING:
    from app.models.user import User

# Full-text search document: title (weight A), company (B), description (C).
# 'simple' config = no stemming/stop words, so English and Roman Urdu behave the same.
SEARCH_VECTOR_SQL = (
    "setweight(to_tsvector('simple'::regconfig, coalesce(title, '')), 'A') || "
    "setweight(to_tsvector('simple'::regconfig, coalesce(company_name, '')), 'B') || "
    "setweight(to_tsvector('simple'::regconfig, coalesce(description, '')), 'C')"
)


class Opportunity(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "opportunities"

    title: Mapped[str] = mapped_column(String(120), nullable=False)
    company_name: Mapped[str] = mapped_column(String(120), nullable=False)
    # INDEX: type and field (public filters).
    type: Mapped[OpportunityType] = mapped_column(
        pg_enum(OpportunityType, "opportunity_type"), index=True, nullable=False
    )
    field: Mapped[FieldKey] = mapped_column(
        pg_enum(FieldKey, "field_key"), index=True, nullable=False
    )
    location: Mapped[str] = mapped_column(String(100), nullable=False)
    is_remote: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    apply_link: Mapped[str] = mapped_column(String(300), nullable=False)
    # INDEX: deadline (hide past posts; future "expire" job).
    deadline: Mapped[date | None] = mapped_column(Date, index=True, nullable=True)

    contact_person: Mapped[str] = mapped_column(String(100), nullable=False)
    contact_email: Mapped[str] = mapped_column(String(254), nullable=False)
    contact_phone: Mapped[str | None] = mapped_column(String(20), nullable=True)

    status: Mapped[OpportunityStatus] = mapped_column(
        pg_enum(OpportunityStatus, "opportunity_status"),
        nullable=False,
        default=OpportunityStatus.PENDING,
        server_default=OpportunityStatus.PENDING.value,
    )
    reject_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Warning for the admin queue: scam words found (#63) or hidden after reports (#19). Never shown publicly.
    flag_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # Time of the last admin decision (approve or reject); with approved_by it gives the approval time.
    reviewed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    posted_by: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    approved_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    # The company account that owns the post (the owner, even when a recruiter posted it, #101).
    company_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)

    # ---- Phase 3 ----
    # #40: on-site, remote or hybrid (is_remote stays true for remote, for older filters).
    work_mode: Mapped[str] = mapped_column(String(10), nullable=False, default="onsite", server_default="onsite")
    # #66: optional salary range per month, or "Negotiable".
    salary_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    salary_max: Mapped[int | None] = mapped_column(Integer, nullable=True)
    salary_currency: Mapped[str] = mapped_column(String(5), nullable=False, default="PKR", server_default="PKR")
    salary_negotiable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    # #43: none, test, interview, test_and_interview; interview online or at the office; the test to take.
    hiring_process: Mapped[str] = mapped_column(String(20), nullable=False, default="none", server_default="none")
    interview_mode: Mapped[str | None] = mapped_column(String(10), nullable=True)
    test_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("skill_tests.id", ondelete="SET NULL"), nullable=True)
    # #71: a job with a company abroad (remote from Pakistan).
    is_abroad: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    # Fix List 2 #15: who the company wants for this job (intern, beginner, intermediate, expert).
    level: Mapped[str | None] = mapped_column(String(15), nullable=True)
    # #69: pinned by an admin to the top ("Featured").
    pinned_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    # Generated by PostgreSQL; never written by the app. Deferred so normal SELECTs skip it.
    search_vector: Mapped[str] = deferred(
        mapped_column(
            TSVECTOR, Computed(SEARCH_VECTOR_SQL, persisted=True), nullable=False
        )
    )

    poster: Mapped[User] = relationship(foreign_keys=[posted_by], lazy="raise")

    __table_args__ = (
        CheckConstraint(
            "status <> 'rejected' OR reject_reason IS NOT NULL",
            name="reject_reason_required",
        ),
        CheckConstraint(
            "char_length(description) BETWEEN 20 AND 5000", name="description_length"
        ),
        # INDEX: opportunities(status, created_at DESC, id DESC): admin queue by status, newest first.
        Index(
            "ix_opportunities_status_created_at_id",
            "status",
            text("created_at DESC"),
            text("id DESC"),
        ),
        # INDEX: partial index for the public list (status = 'approved'), newest first.
        Index(
            "ix_opportunities_approved_created_at_id",
            text("created_at DESC"),
            text("id DESC"),
            postgresql_where=text("status = 'approved'"),
        ),
        # INDEX: "my posts", newest first.
        Index(
            "ix_opportunities_posted_by_created_at",
            "posted_by",
            text("created_at DESC"),
        ),
        # INDEX: full-text search (q filter).
        Index(
            "ix_opportunities_search_vector", "search_vector", postgresql_using="gin"
        ),
        # INDEX: a company's posts (owner + recruiters), newest first.
        Index("ix_opportunities_company_id_created_at", "company_id", text("created_at DESC")),
        CheckConstraint("work_mode IN ('onsite','remote','hybrid')", name="work_mode_known"),
        CheckConstraint(
            "hiring_process IN ('none','test','interview','test_and_interview')", name="hiring_process_known"
        ),
        CheckConstraint(
            "salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max", name="salary_range_order"
        ),
        CheckConstraint(
            "level IS NULL OR level IN ('intern','beginner','intermediate','expert')", name="level_known"
        ),
    )
