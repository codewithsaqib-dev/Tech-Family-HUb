from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    ForeignKey,
    Index,
    String,
    Text,
    Uuid,
    false,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, CITEXT, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, Timestamps, UTCDateTime, pg_enum
from app.models.enums import ExperienceLevel, FieldKey, LookingFor

if TYPE_CHECKING:
    from app.models.user import User


def _text_array_literal(values: list[str]) -> str:
    """ARRAY['a','b']::text[] from our own enum constants (never from user input)."""
    return "ARRAY[" + ", ".join(f"'{v}'" for v in values) + "]::text[]"


_FIELD_VALUES = _text_array_literal([f.value for f in FieldKey])
_LOOKING_VALUES = _text_array_literal([v.value for v in LookingFor])


class Profile(Timestamps, Base):
    """One-to-one with users. Member personal data: visible to the owner and admins only."""

    __tablename__ = "profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    whatsapp: Mapped[str | None] = mapped_column(String(20), nullable=True)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    country: Mapped[str] = mapped_column(
        String(56), nullable=False, default="Pakistan", server_default="Pakistan"
    )
    institution: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # text[] of FieldKey values: one row per member, GIN-indexed for "members in field X" queries.
    fields: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    # Members only. Fix List 2 #15: companies and clients no longer give "the level they usually hire" (the level
    # belongs to each job instead), so it is empty for them.
    level: Mapped[ExperienceLevel | None] = mapped_column(
        pg_enum(ExperienceLevel, "experience_level"), nullable=True
    )
    linkedin_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    github_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    portfolio_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    other_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # text[] of LookingFor values.
    looking_for: Mapped[list[str]] = mapped_column(
        ARRAY(Text), nullable=False, default=list
    )

    # ---- #35 Career Profile ----
    # Public link: techfamilyhub.com/u/<username> (#55). Letters, digits and hyphens.
    username: Mapped[str | None] = mapped_column(CITEXT(), unique=True, nullable=True)
    headline: Mapped[str | None] = mapped_column(String(120), nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Private: only the member and admins see these (never on public pages).
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(20), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    province: Mapped[str | None] = mapped_column(String(80), nullable=True)
    district: Mapped[str | None] = mapped_column(String(80), nullable=True)
    address: Mapped[str | None] = mapped_column(String(200), nullable=True)
    avatar_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True
    )
    cv_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True
    )
    # 35-4: employed, unemployed, student, freelancer.
    employment_status: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # #54: open_to_work, hiring, freelance, not_looking.
    work_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="not_looking", server_default="not_looking"
    )
    # [{"name": "React", "level": "intermediate"}] and [{"name": "Urdu", "level": "native"}]
    skills: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    languages: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    # [{"label": "Behance", "url": "https://..."}]
    extra_links: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    # #24 / #99 freelancer: services, rate, available_from, weekly_hours, note.
    freelance: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    # 35-8: saved resume builder choices (colour, font, template, sections, summary).
    resume_settings: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    # Privacy: everything is private by default (#11).
    is_public: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    show_in_directory: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    # #18 verified member (an admin checked LinkedIn / GitHub) and #60 member spotlight.
    verified_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    verified_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    spotlight_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    spotlight_note: Mapped[str | None] = mapped_column(String(300), nullable=True)

    user: Mapped[User] = relationship(
        back_populates="profile", lazy="raise", foreign_keys=[user_id]
    )

    __table_args__ = (
        CheckConstraint(
            "linkedin_url IS NOT NULL OR github_url IS NOT NULL OR portfolio_url IS NOT NULL OR other_url IS NOT NULL",
            name="at_least_one_link",
        ),
        CheckConstraint(
            f"cardinality(fields) >= 1 AND fields <@ {_FIELD_VALUES}",
            name="fields_valid",
        ),
        CheckConstraint(
            f"looking_for <@ {_LOOKING_VALUES}",
            name="looking_for_valid",
        ),
        # INDEX: GIN on fields (e.g. WHERE fields @> ARRAY['ai']).
        Index("ix_profiles_fields_gin", "fields", postgresql_using="gin"),
        # INDEX: lower(city) for the distinct-city count on the home page.
        Index("ix_profiles_lower_city", text("lower(city)")),
        CheckConstraint(
            "username ~ '^[a-z0-9][a-z0-9-]{2,29}$'", name="username_format"
        ),
        CheckConstraint(
            "gender IS NULL OR gender IN ('male','female','other','prefer_not')",
            name="gender_known",
        ),
        CheckConstraint(
            "work_status IN ('open_to_work','hiring','freelance','not_looking')",
            name="work_status_known",
        ),
        # INDEX: directory / Find Talent lists only members who opted in (#11, #25).
        Index(
            "ix_profiles_directory",
            "work_status",
            postgresql_where=text("show_in_directory"),
        ),
        # INDEX: alumni pages by university (#61).
        Index("ix_profiles_lower_institution", text("lower(institution)")),
    )
