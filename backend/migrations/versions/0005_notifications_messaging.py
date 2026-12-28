"""notifications (#34) and in-site messaging (#42)

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TZ = sa.DateTime(timezone=True)
NOW = sa.text("now()")


def _ts() -> list[sa.Column]:
    return [
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        sa.Column("updated_at", TZ, nullable=False, server_default=NOW),
    ]


def _fk(table: str, col: str, ref: str, ondelete: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint([col], [f"{ref}.id"], ondelete=ondelete, name=f"fk_{table}_{col}_{ref}")


def upgrade() -> None:
    op.create_table(
        "notifications",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.String(40), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("body", sa.String(500), nullable=True),
        sa.Column("link", sa.String(300), nullable=True),
        sa.Column("read_at", TZ, nullable=True),
        *_ts(),
        _fk("notifications", "user_id", "users", "CASCADE"),
        sa.PrimaryKeyConstraint("id", name="pk_notifications"),
    )
    op.create_index("ix_notifications_user_id_created_at", "notifications", ["user_id", sa.text("created_at DESC")])
    op.create_index("ix_notifications_unread", "notifications", ["user_id"], postgresql_where=sa.text("read_at IS NULL"))

    op.create_table(
        "conversations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_a", sa.Uuid(), nullable=False),
        sa.Column("user_b", sa.Uuid(), nullable=False),
        sa.Column("started_by", sa.Uuid(), nullable=False),
        sa.Column("last_message_at", TZ, nullable=False, server_default=NOW),
        sa.Column("a_read_at", TZ, nullable=True),
        sa.Column("b_read_at", TZ, nullable=True),
        sa.Column("blocked_by", sa.Uuid(), nullable=True),
        *_ts(),
        sa.CheckConstraint("user_a < user_b", name="ck_conversations_ordered_pair"),
        _fk("conversations", "user_a", "users", "CASCADE"),
        _fk("conversations", "user_b", "users", "CASCADE"),
        _fk("conversations", "started_by", "users", "CASCADE"),
        _fk("conversations", "blocked_by", "users", "SET NULL"),
        sa.PrimaryKeyConstraint("id", name="pk_conversations"),
        sa.UniqueConstraint("user_a", "user_b", name="uq_conversations_pair"),
    )
    op.create_index("ix_conversations_user_a_last", "conversations", ["user_a", sa.text("last_message_at DESC")])
    op.create_index("ix_conversations_user_b_last", "conversations", ["user_b", sa.text("last_message_at DESC")])

    op.create_table(
        "messages",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("conversation_id", sa.Uuid(), nullable=False),
        sa.Column("sender_id", sa.Uuid(), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        *_ts(),
        sa.CheckConstraint("char_length(body) BETWEEN 1 AND 2000", name="ck_messages_body_length"),
        _fk("messages", "conversation_id", "conversations", "CASCADE"),
        _fk("messages", "sender_id", "users", "CASCADE"),
        sa.PrimaryKeyConstraint("id", name="pk_messages"),
    )
    op.create_index("ix_messages_conversation_id_created_at", "messages", ["conversation_id", sa.text("created_at DESC")])

    op.create_table(
        "conversation_reports",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("conversation_id", sa.Uuid(), nullable=False),
        sa.Column("reporter_id", sa.Uuid(), nullable=False),
        sa.Column("reason", sa.String(30), nullable=False),
        sa.Column("details", sa.String(1000), nullable=True),
        sa.Column("status", sa.String(15), nullable=False, server_default="open"),
        *_ts(),
        sa.CheckConstraint("status IN ('open','dismissed','action_taken')", name="ck_conversation_reports_status_known"),
        _fk("conversation_reports", "conversation_id", "conversations", "CASCADE"),
        _fk("conversation_reports", "reporter_id", "users", "CASCADE"),
        sa.PrimaryKeyConstraint("id", name="pk_conversation_reports"),
    )
    op.create_index(
        "ix_conversation_reports_status_created_at", "conversation_reports", ["status", sa.text("created_at DESC")]
    )


def downgrade() -> None:
    op.drop_table("conversation_reports")
    op.drop_table("messages")
    op.drop_table("conversations")
    op.drop_table("notifications")
