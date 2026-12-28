"""#12 events with registration, #76 certificates, #84 QR check-in, #86 gallery, #90 volunteers,
#83 hackathons (teams, submissions, judges, scores), #78 recordings."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Integer, String, Text, UniqueConstraint, Uuid, false, text
from sqlalchemy.dialects.postgresql import ARRAY, CITEXT
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey


class Event(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "events"

    slug: Mapped[str] = mapped_column(CITEXT(), nullable=False, unique=True)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    kind: Mapped[str] = mapped_column(String(15), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    starts_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False)
    ends_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False)
    location: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    # Shown only to registered people.
    online_link: Mapped[str | None] = mapped_column(String(300), nullable=True)
    cover_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True)
    capacity: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="draft", server_default="draft")
    recording_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    volunteers_needed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    certificates_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=text("true"))
    gallery_ids: Mapped[list[uuid.UUID]] = mapped_column(ARRAY(Uuid), nullable=False, default=list, server_default=text("'{}'::uuid[]"))
    results_published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    created_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    # Fix List 2 #27: events by others that admins add to the map (organizer and their own page), and the field.
    organizer: Mapped[str | None] = mapped_column(String(120), nullable=True)
    external_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    field: Mapped[str | None] = mapped_column(String(30), nullable=True)

    __table_args__ = (
        CheckConstraint("kind IN ('session','workshop','webinar','hackathon','meetup')", name="kind_known"),
        CheckConstraint("status IN ('draft','published','cancelled')", name="status_known"),
        CheckConstraint("ends_at >= starts_at", name="dates_order"),
        CheckConstraint("slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'", name="slug_format"),
        Index("ix_events_status_starts_at", "status", "starts_at"),
    )


class EventRegistration(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "event_registrations"

    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("events.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    role: Mapped[str] = mapped_column(String(10), nullable=False, default="attendee", server_default="attendee")
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="registered", server_default="registered")
    # Shown as a QR code; scanned at the door (#84).
    checkin_code: Mapped[str] = mapped_column(String(16), nullable=False, unique=True)
    checked_in_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    # Public verification code on the certificate (#76).
    certificate_code: Mapped[str | None] = mapped_column(String(16), nullable=True, unique=True)
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)

    __table_args__ = (
        UniqueConstraint("event_id", "user_id", name="uq_event_registrations_event_user"),
        CheckConstraint("role IN ('attendee','volunteer')", name="role_known"),
        CheckConstraint("status IN ('registered','cancelled')", name="status_known"),
    )


class HackTeam(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "hack_teams"

    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("events.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    leader_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    member_ids: Mapped[list[uuid.UUID]] = mapped_column(ARRAY(Uuid), nullable=False, default=list, server_default=text("'{}'::uuid[]"))
    join_code: Mapped[str] = mapped_column(String(12), nullable=False, unique=True)
    # Project submission
    project_title: Mapped[str | None] = mapped_column(String(150), nullable=True)
    project_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    repo_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    demo_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    __table_args__ = (UniqueConstraint("event_id", "name", name="uq_hack_teams_event_name"),)


class EventJudge(Base):
    __tablename__ = "event_judges"

    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("events.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)


class HackScore(Base):
    __tablename__ = "hack_scores"

    team_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("hack_teams.id", ondelete="CASCADE"), primary_key=True)
    judge_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))

    __table_args__ = (CheckConstraint("score BETWEEN 0 AND 100", name="score_range"),)
