"""#40 Company profile form (+ #32 public page, #105 culture), #57/#74 follows, #131 watch list."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Integer, String, Text, Uuid, false, text
from sqlalchemy.dialects.postgresql import ARRAY, CITEXT, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey


class CompanyProfile(Timestamps, Base):
    """One per company account (the owner). Every field is required except social links (Saqib, 7 Dec);
    the service checks completeness, so a company can save the long form step by step."""

    __tablename__ = "company_profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    # Public page: techfamilyhub.com/companies/<slug> (#32).
    slug: Mapped[str | None] = mapped_column(CITEXT(), unique=True, nullable=True)
    company_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    logo_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True)
    about: Mapped[str | None] = mapped_column(Text, nullable=True)
    founded_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fields: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list, server_default=text("'{}'::text[]"))
    services: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list, server_default=text("'{}'::text[]"))
    team_size: Mapped[str | None] = mapped_column(String(10), nullable=True)
    country: Mapped[str | None] = mapped_column(String(56), nullable=True)
    province: Mapped[str | None] = mapped_column(String(80), nullable=True)
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    address: Mapped[str | None] = mapped_column(String(200), nullable=True)
    work_mode: Mapped[str | None] = mapped_column(String(10), nullable=True)
    website: Mapped[str | None] = mapped_column(String(300), nullable=True)
    official_email: Mapped[str | None] = mapped_column(String(254), nullable=True)
    office_phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    linkedin_page: Mapped[str | None] = mapped_column(String(300), nullable=True)
    registration_type: Mapped[str | None] = mapped_column(String(10), nullable=True)
    registration_number: Mapped[str | None] = mapped_column(String(60), nullable=True)
    registration_doc_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True)
    # Contact Person: name, designation (typed), email, phone, whatsapp, profile_url. Private (admins only).
    contact: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb"))
    authorization_letter_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True
    )
    office_photo_ids: Mapped[list[uuid.UUID]] = mapped_column(
        ARRAY(Uuid), nullable=False, default=list, server_default=text("'{}'::uuid[]")
    )
    show_office_photos: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    maps_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Only the links the company has: facebook, instagram, github.
    socials: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb"))
    hiring_roles: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list, server_default=text("'{}'::text[]"))
    offers_internships: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    # #105: benefits, office life text, team photo ids.
    culture: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb"))
    submitted_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    # Fix List 2 #18: the admin follows up companies that have not finished their profile.
    last_contacted_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    follow_up_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Admin checklist + verification call (#40): registration_checked, documents_reviewed, letter_reviewed,
    # photos_reviewed, call_done, call_by, call_at, call_outcome, call_notes, watchlist_hits.
    verification: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb"))

    __table_args__ = (
        CheckConstraint("slug ~ '^[a-z0-9][a-z0-9-]{2,59}$'", name="slug_format"),
        CheckConstraint("team_size IS NULL OR team_size IN ('1-10','11-50','51-200','200+')", name="team_size_known"),
        CheckConstraint("work_mode IS NULL OR work_mode IN ('onsite','remote','hybrid')", name="work_mode_known"),
        CheckConstraint(
            "registration_type IS NULL OR registration_type IN ('secp','ntn','pseb','foreign')",
            name="registration_type_known",
        ),
    )


class Follow(Base):
    """#57 / #74: follow a company or a member to get notified when they post."""

    __tablename__ = "follows"

    follower_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    target_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))

    __table_args__ = (
        CheckConstraint("follower_id <> target_id", name="not_self"),
        # INDEX: followers of a company (notify on new job).
        Index("ix_follows_target_id", "target_id"),
    )


class WatchlistEntry(UUIDPrimaryKey, Timestamps, Base):
    """#131: private list of removed scammers (emails, phones, names, domains, registration numbers).
    Never public. New company sign-ups and profiles are checked against it."""

    __tablename__ = "watchlist_entries"

    kind: Mapped[str] = mapped_column(String(15), nullable=False)
    value: Mapped[str] = mapped_column(String(254), nullable=False)
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    added_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    __table_args__ = (
        CheckConstraint("kind IN ('email','phone','name','domain','registration')", name="kind_known"),
        Index("ix_watchlist_entries_kind_value", "kind", "value", unique=True),
    )
