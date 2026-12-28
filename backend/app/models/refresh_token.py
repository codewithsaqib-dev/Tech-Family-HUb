import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.clock import utcnow
from app.models.base import Base, UTCDateTime, UUIDPrimaryKey


class RefreshToken(UUIDPrimaryKey, Base):
    """Opaque refresh tokens. Only a SHA-256 hash is stored; the raw token lives in an httpOnly cookie.
    Each refresh rotates the token; re-using a revoked token revokes the whole family for that user."""

    __tablename__ = "refresh_tokens"

    # INDEX: user_id (revoke all on logout-everywhere, reuse detection, account rejection).
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    # UNIQUE: token_hash (lookup on every refresh).
    token_hash: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        UTCDateTime, default=utcnow, server_default=func.now(), nullable=False
    )
    # INDEX: expires_at (periodic clean-up of old rows).
    expires_at: Mapped[datetime] = mapped_column(
        UTCDateTime, index=True, nullable=False
    )
    revoked_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    # #49 active sessions: every token in one login chain shares a session id (rotation keeps it).
    session_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, index=True, nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(300), nullable=True)
    ip: Mapped[str | None] = mapped_column(String(45), nullable=True)
    # When this login started (kept across rotation).
    session_started_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

