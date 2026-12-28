"""Fix List 2 new features (10 Dec 2026): interview experiences (#23), internship certificates (#24) and the daily
streak (#26). The university leaderboard (#25), scam checker (#21), CV review (#22) and the events map (#27) need
no tables of their own."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, CheckConstraint, Date, ForeignKey, Index, Integer, PrimaryKeyConstraint, String, Text, Uuid, false, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey


class InterviewExperience(UUIDPrimaryKey, Timestamps, Base):
    """#23 a member's interview story. A moderator checks it before it is public; the name can be hidden."""

    __tablename__ = "interview_experiences"

    author_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    # The company's account when it is on the site (its page then shows the story), else only the typed name.
    company_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    company_name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(120), nullable=False)
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    rounds: Mapped[int] = mapped_column(Integer, nullable=False)
    questions: Mapped[str] = mapped_column(Text, nullable=False)
    experience: Mapped[str] = mapped_column(Text, nullable=False)
    duration: Mapped[str | None] = mapped_column(String(60), nullable=True)
    difficulty: Mapped[str] = mapped_column(String(10), nullable=False, default="medium", server_default="medium")
    result: Mapped[str] = mapped_column(String(10), nullable=False)
    interview_month: Mapped[date | None] = mapped_column(Date, nullable=True)
    anonymous: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="pending", server_default="pending")
    reject_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    __table_args__ = (
        CheckConstraint("rounds BETWEEN 1 AND 15", name="rounds_range"),
        CheckConstraint("difficulty IN ('easy','medium','hard')", name="difficulty_known"),
        CheckConstraint("result IN ('offer','no_offer','waiting','declined')", name="result_known"),
        CheckConstraint("status IN ('pending','published','rejected')", name="status_known"),
        # INDEX: the public list and the moderation queue, newest first.
        Index("ix_interview_experiences_status_created_at", "status", text("created_at DESC")),
        # INDEX: a company page's stories.
        Index("ix_interview_experiences_company_id", "company_id"),
        Index("ix_interview_experiences_author_id", "author_id"),
    )


class InternshipCertificate(UUIDPrimaryKey, Timestamps, Base):
    """#24 issued by a company when an internship ends. Anyone can check the code on /certificates/<code>."""

    __tablename__ = "internship_certificates"

    code: Mapped[str] = mapped_column(String(16), nullable=False, unique=True)
    company_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    company_name: Mapped[str] = mapped_column(String(120), nullable=False)
    # The intern's account when they are a member (the certificate then shows in their profile).
    intern_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    intern_name: Mapped[str] = mapped_column(String(100), nullable=False)
    role: Mapped[str] = mapped_column(String(120), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    note: Mapped[str | None] = mapped_column(String(300), nullable=True)
    signed_by: Mapped[str] = mapped_column(String(100), nullable=False)
    issued_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    __table_args__ = (
        CheckConstraint("end_date >= start_date", name="dates_order"),
        Index("ix_internship_certificates_company_id", "company_id", text("created_at DESC")),
        Index("ix_internship_certificates_intern_id", "intern_id"),
    )


class DailyActivity(Base):
    """#26 one row per member per day on which they did something useful (not just opening the site).
    `actions` lists what they did that day, e.g. {"roadmap_step", "answer"}."""

    __tablename__ = "daily_activity"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    day: Mapped[date] = mapped_column(Date, nullable=False)
    actions: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")
    kinds: Mapped[str] = mapped_column(String(200), nullable=False, default="", server_default="")

    __table_args__ = (PrimaryKeyConstraint("user_id", "day", name="pk_daily_activity"),)
