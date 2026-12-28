import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Index, Uuid, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.clock import utcnow
from app.models.base import Base, UTCDateTime


class ApplicationClick(Base):
    """A signed-in member opened an opportunity's apply link ("my applications").
    One row per pair; repeat clicks update clicked_at."""

    __tablename__ = "application_clicks"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    opportunity_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("opportunities.id", ondelete="CASCADE"), primary_key=True
    )
    clicked_at: Mapped[datetime] = mapped_column(
        UTCDateTime, default=utcnow, server_default=func.now(), nullable=False
    )

    __table_args__ = (
        # INDEX: "my applications", newest first.
        Index(
            "ix_application_clicks_user_id_clicked_at",
            "user_id",
            text("clicked_at DESC"),
            text("opportunity_id DESC"),
        ),
        # INDEX: opportunity_id (click counts per opportunity).
        Index("ix_application_clicks_opportunity_id", "opportunity_id"),
    )
