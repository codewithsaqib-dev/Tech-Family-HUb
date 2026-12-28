"""#43 Skill tests: made by admins, companies and verified professionals; admin-approved; badges on profiles."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Integer, String, Text, Uuid, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey


class SkillTest(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "skill_tests"

    creator_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    # "website" (admins), "company" or "professional": shown as "Created by ..." on the test and badge.
    creator_kind: Mapped[str] = mapped_column(String(15), nullable=False)
    creator_label: Mapped[str] = mapped_column(String(120), nullable=False)
    # For company tests: the company account that owns it (its recruiters can use it too).
    company_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    skill: Mapped[str] = mapped_column(String(60), nullable=False)
    level: Mapped[str] = mapped_column(String(15), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    time_limit_min: Mapped[int] = mapped_column(Integer, nullable=False)
    pass_mark: Mapped[int] = mapped_column(Integer, nullable=False, default=70, server_default=text("70"))
    # [{"q": "...", "options": ["a","b","c","d"], "answer": 2, "explanation": "..."}], 10-50 items.
    questions: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="pending", server_default="pending")
    reject_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    __table_args__ = (
        CheckConstraint("creator_kind IN ('website','company','professional')", name="creator_kind_known"),
        CheckConstraint("level IN ('beginner','intermediate','advanced')", name="level_known"),
        CheckConstraint("status IN ('pending','approved','rejected')", name="status_known"),
        CheckConstraint("pass_mark BETWEEN 40 AND 100", name="pass_mark_range"),
        CheckConstraint("time_limit_min BETWEEN 5 AND 120", name="time_limit_range"),
        Index("ix_skill_tests_status_skill", "status", "skill"),
    )


class TestAttempt(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "test_attempts"

    test_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("skill_tests.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    deadline_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False)
    # Shuffled order of questions, and of the options inside each question, for this attempt.
    question_order: Mapped[list[int]] = mapped_column(JSONB, nullable=False)
    option_orders: Mapped[list[list[int]]] = mapped_column(JSONB, nullable=False)
    answers: Mapped[list[int | None] | None] = mapped_column(JSONB, nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)

    __table_args__ = (Index("ix_test_attempts_user_id_test_id", "user_id", "test_id"),)
