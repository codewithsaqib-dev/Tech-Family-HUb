import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Index, Uuid, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.clock import utcnow
from app.models.base import Base, UTCDateTime


class SavedOpportunity(Base):
    """A member bookmarked an opportunity. Composite primary key = one row per pair."""

    __tablename__ = "saved_opportunities"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    opportunity_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("opportunities.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(
        UTCDateTime, default=utcnow, server_default=func.now(), nullable=False
    )

    __table_args__ = (
        # INDEX: "my saved", newest first.
        Index(
            "ix_saved_opportunities_user_id_created_at",
            "user_id",
            text("created_at DESC"),
            text("opportunity_id DESC"),
        ),
        # INDEX: opportunity_id (cascade deletes, "who saved this").
        Index("ix_saved_opportunities_opportunity_id", "opportunity_id"),
    )
