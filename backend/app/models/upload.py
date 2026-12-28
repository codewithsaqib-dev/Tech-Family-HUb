from __future__ import annotations

import uuid

from sqlalchemy import Boolean, ForeignKey, Index, Integer, String, Uuid, false
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UUIDPrimaryKey


class Upload(UUIDPrimaryKey, Timestamps, Base):
    """A file a user uploaded (photo, certificate, CV, company document). The bytes live on disk
    (settings.UPLOAD_DIR / stored_name); this row says who owns it and who may see it."""

    __tablename__ = "uploads"

    owner_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    # What the file is for, e.g. "avatar", "certificate", "cv", "logo", "registration_doc" (see core/storage.py).
    kind: Mapped[str] = mapped_column(String(30), nullable=False)
    # Public files (photos, logos) can be seen by anyone with the link; private ones only by the owner and admins.
    is_public: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    content_type: Mapped[str] = mapped_column(String(100), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    original_name: Mapped[str] = mapped_column(String(200), nullable=False)
    stored_name: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)

    __table_args__ = (
        # INDEX: "my files" and clean-up when an account is deleted.
        Index("ix_uploads_owner_id_kind", "owner_id", "kind"),
    )
