import uuid

from sqlalchemy import ForeignKey, Index, String, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UUIDPrimaryKey


class AdminAction(UUIDPrimaryKey, Timestamps, Base):
    """#108 Audit log: who did what in the admin panel, and when. Rows are never edited.
    admin_name is copied at the time, so the log still reads well if the admin account is removed."""

    __tablename__ = "admin_actions"

    admin_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    admin_name: Mapped[str] = mapped_column(String(100), nullable=False)
    action: Mapped[str] = mapped_column(String(50), nullable=False)
    target_type: Mapped[str] = mapped_column(String(30), nullable=False)
    target_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    summary: Mapped[str] = mapped_column(String(300), nullable=False)

    __table_args__ = (
        # INDEX: newest-first log with keyset pagination, and per-admin filter.
        Index(
            "ix_admin_actions_created_at_id", text("created_at DESC"), text("id DESC")
        ),
        Index(
            "ix_admin_actions_admin_id_created_at", "admin_id", text("created_at DESC")
        ),
    )
