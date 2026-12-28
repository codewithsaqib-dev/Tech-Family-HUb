"""#42 In-site messaging: companies and members talk on the site, so nobody has to share a WhatsApp number."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey


class Conversation(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "conversations"

    # The two people, stored in a fixed order (user_a < user_b) so a pair has one conversation.
    user_a: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    user_b: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    started_by: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    last_message_at: Mapped[datetime] = mapped_column(
        UTCDateTime, nullable=False, server_default=text("now()")
    )
    a_read_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    b_read_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    # Set when one side blocks the other; nobody can send until it is cleared.
    blocked_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    __table_args__ = (
        UniqueConstraint("user_a", "user_b", name="uq_conversations_pair"),
        CheckConstraint("user_a < user_b", name="ordered_pair"),
        # INDEX: inbox of each side, newest first.
        Index("ix_conversations_user_a_last", "user_a", text("last_message_at DESC")),
        Index("ix_conversations_user_b_last", "user_b", text("last_message_at DESC")),
    )


class Message(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "messages"

    conversation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False
    )
    sender_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        CheckConstraint("char_length(body) BETWEEN 1 AND 2000", name="body_length"),
        Index(
            "ix_messages_conversation_id_created_at",
            "conversation_id",
            text("created_at DESC"),
        ),
    )


class ConversationReport(UUIDPrimaryKey, Timestamps, Base):
    """A member reports a conversation (spam, scam, harassment); admins with the Reports permission review it."""

    __tablename__ = "conversation_reports"

    conversation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False
    )
    reporter_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    reason: Mapped[str] = mapped_column(String(30), nullable=False)
    details: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    status: Mapped[str] = mapped_column(
        String(15), nullable=False, default="open", server_default="open"
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('open','dismissed','action_taken')", name="status_known"
        ),
        Index(
            "ix_conversation_reports_status_created_at",
            "status",
            text("created_at DESC"),
        ),
    )
