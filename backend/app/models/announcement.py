import uuid

from sqlalchemy import Boolean, ForeignKey, Index, String, Uuid, false, text

MAX_ACTIVE = 5
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UUIDPrimaryKey


class Announcement(UUIDPrimaryKey, Timestamps, Base):
    """Site-wide announcement bar (#21). Fix List 2 #9: several can be active at once (up to MAX_ACTIVE);
    the bar runs them one after another like a news ticker."""

    __tablename__ = "announcements"

    message: Mapped[str] = mapped_column(String(200), nullable=False)
    link: Mapped[str | None] = mapped_column(String(300), nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    __table_args__ = (
        # INDEX: the active ones, newest first, for the public bar.
        Index(
            "ix_announcements_active",
            "created_at",
            postgresql_where=text("is_active"),
        ),
    )
