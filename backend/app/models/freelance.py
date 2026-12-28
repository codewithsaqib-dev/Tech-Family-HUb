"""#95 client projects, #96 proposals, #97 gigs, #98 reviews, #99 availability, #100 invoices."""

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
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey


class ClientProject(UUIDPrimaryKey, Timestamps, Base):
    """A small paid project posted by a client (checked by the team before it goes live)."""

    __tablename__ = "client_projects"

    client_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    field: Mapped[str | None] = mapped_column(String(40), nullable=True)
    skills: Mapped[list[str]] = mapped_column(
        ARRAY(String(60)),
        nullable=False,
        default=list,
        server_default=text("'{}'::varchar[]"),
    )
    budget_min: Mapped[int] = mapped_column(Integer, nullable=False)
    budget_max: Mapped[int] = mapped_column(Integer, nullable=False)
    deadline: Mapped[date | None] = mapped_column(Date, nullable=True)
    remote: Mapped[bool] = mapped_column(
        nullable=False, default=True, server_default=text("true")
    )
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    # pending -> open -> in_progress -> completed; also rejected / closed / cancelled
    status: Mapped[str] = mapped_column(
        String(12), nullable=False, default="pending", server_default="pending"
    )
    reject_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
    hired_proposal_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending','open','rejected','in_progress','completed','closed','cancelled')",
            name="status_known",
        ),
        CheckConstraint(
            "budget_min >= 0 AND budget_max >= budget_min", name="budget_order"
        ),
        Index("ix_client_projects_status_created_at", "status", "created_at"),
    )


class Proposal(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "proposals"

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("client_projects.id", ondelete="CASCADE"), nullable=False
    )
    freelancer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    price: Mapped[int] = mapped_column(Integer, nullable=False)
    days: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(10), nullable=False, default="sent", server_default="sent"
    )

    __table_args__ = (
        UniqueConstraint(
            "project_id", "freelancer_id", name="uq_proposals_project_freelancer"
        ),
        CheckConstraint(
            "status IN ('sent','shortlisted','accepted','declined','withdrawn')",
            name="status_known",
        ),
        CheckConstraint("price > 0 AND days > 0", name="positive"),
        Index("ix_proposals_freelancer_id", "freelancer_id"),
    )


class Gig(UUIDPrimaryKey, Timestamps, Base):
    """A fixed-price service, e.g. "Landing page for Rs 15,000"."""

    __tablename__ = "gigs"

    freelancer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    field: Mapped[str | None] = mapped_column(String(40), nullable=True)
    tags: Mapped[list[str]] = mapped_column(
        ARRAY(String(60)),
        nullable=False,
        default=list,
        server_default=text("'{}'::varchar[]"),
    )
    price: Mapped[int] = mapped_column(Integer, nullable=False)
    delivery_days: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    includes: Mapped[list[str]] = mapped_column(
        ARRAY(String(120)),
        nullable=False,
        default=list,
        server_default=text("'{}'::varchar[]"),
    )
    image_ids: Mapped[list[uuid.UUID]] = mapped_column(
        ARRAY(Uuid), nullable=False, default=list, server_default=text("'{}'::uuid[]")
    )
    # active / paused / hidden (hidden by moderators)
    status: Mapped[str] = mapped_column(
        String(10), nullable=False, default="active", server_default="active"
    )

    __table_args__ = (
        CheckConstraint("status IN ('active','paused','hidden')", name="status_known"),
        CheckConstraint("price > 0 AND delivery_days > 0", name="positive"),
        Index("ix_gigs_status_created_at", "status", "created_at"),
    )


class GigOrder(UUIDPrimaryKey, Timestamps, Base):
    """A client asks for a gig. Payment happens outside the site."""

    __tablename__ = "gig_orders"

    gig_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("gigs.id", ondelete="CASCADE"), nullable=False
    )
    client_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    freelancer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    message: Mapped[str] = mapped_column(Text, nullable=False)
    price: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        String(12), nullable=False, default="requested", server_default="requested"
    )
    completed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    __table_args__ = (
        CheckConstraint(
            "status IN ('requested','accepted','declined','completed','cancelled')",
            name="status_known",
        ),
        Index("ix_gig_orders_client_id", "client_id"),
        Index("ix_gig_orders_freelancer_id", "freelancer_id"),
    )


class FreelanceReview(UUIDPrimaryKey, Timestamps, Base):
    """#98 a rating after finished work, from either side."""

    __tablename__ = "freelance_reviews"

    project_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("client_projects.id", ondelete="CASCADE"), nullable=True
    )
    order_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("gig_orders.id", ondelete="CASCADE"), nullable=True
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    subject_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    rating: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    text: Mapped[str | None] = mapped_column(String(1000), nullable=True)

    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 5", name="rating_range"),
        CheckConstraint(
            "(project_id IS NULL) <> (order_id IS NULL)", name="one_source"
        ),
        UniqueConstraint(
            "author_id", "project_id", name="uq_freelance_reviews_author_project"
        ),
        UniqueConstraint(
            "author_id", "order_id", name="uq_freelance_reviews_author_order"
        ),
        Index("ix_freelance_reviews_subject_id", "subject_id"),
    )


class Availability(Timestamps, Base):
    """#99 a freelancer's status plus busy dates."""

    __tablename__ = "freelancer_availability"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    status: Mapped[str] = mapped_column(
        String(10), nullable=False, default="available", server_default="available"
    )
    hours_per_week: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    note: Mapped[str | None] = mapped_column(String(200), nullable=True)
    # [{"from": "2026-12-20", "to": "2026-12-28", "note": "exams"}]
    busy: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('available','limited','busy')", name="status_known"
        ),
    )


class Invoice(UUIDPrimaryKey, Timestamps, Base):
    """#100 a simple invoice a freelancer prints or saves as PDF."""

    __tablename__ = "invoices"

    freelancer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    number: Mapped[str] = mapped_column(String(30), nullable=False)
    client_name: Mapped[str] = mapped_column(String(150), nullable=False)
    client_contact: Mapped[str | None] = mapped_column(String(200), nullable=True)
    currency: Mapped[str] = mapped_column(
        String(3), nullable=False, default="PKR", server_default="PKR"
    )
    # [{"description": "...", "qty": 1, "rate": 15000}]
    items: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False)
    discount: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    tax_percent: Mapped[int] = mapped_column(
        SmallInteger, nullable=False, default=0, server_default="0"
    )
    issue_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    payment_details: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(
        String(8), nullable=False, default="draft", server_default="draft"
    )
    project_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("client_projects.id", ondelete="SET NULL"), nullable=True
    )

    __table_args__ = (
        CheckConstraint("status IN ('draft','sent','paid')", name="status_known"),
        CheckConstraint(
            "currency IN ('PKR','USD','EUR','GBP','AED','SAR')", name="currency_known"
        ),
        CheckConstraint(
            "tax_percent BETWEEN 0 AND 50 AND discount >= 0", name="amounts"
        ),
        UniqueConstraint(
            "freelancer_id", "number", name="uq_invoices_freelancer_number"
        ),
    )
