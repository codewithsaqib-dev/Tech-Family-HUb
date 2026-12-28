from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Index, String, UniqueConstraint, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey, pg_enum
from app.models.enums import ReportReason, ReportStatus

if TYPE_CHECKING:
    from app.models.opportunity import Opportunity
    from app.models.user import User


class OpportunityReport(UUIDPrimaryKey, Timestamps, Base):
    """A member's report of a fake, scam or wrong job (#19). One report per member per job."""

    __tablename__ = "opportunity_reports"

    opportunity_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False
    )
    reporter_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    reason: Mapped[ReportReason] = mapped_column(
        pg_enum(ReportReason, "report_reason"), nullable=False
    )
    details: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    status: Mapped[ReportStatus] = mapped_column(
        pg_enum(ReportStatus, "report_status"),
        nullable=False,
        default=ReportStatus.OPEN,
        server_default=ReportStatus.OPEN.value,
    )
    resolved_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    resolved_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    opportunity: Mapped[Opportunity] = relationship(lazy="raise")
    reporter: Mapped[User] = relationship(foreign_keys=[reporter_id], lazy="raise")

    __table_args__ = (
        UniqueConstraint("opportunity_id", "reporter_id"),
        # INDEX: admin "Reports" page, open first and newest first.
        Index(
            "ix_opportunity_reports_status_created_at_id",
            "status",
            text("created_at DESC"),
            text("id DESC"),
        ),
        Index(
            "ix_opportunity_reports_opportunity_id_status", "opportunity_id", "status"
        ),
    )
