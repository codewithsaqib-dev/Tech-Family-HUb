"""reports, announcements, job flags, suspended accounts, closed jobs

Phase 1 of the fix list:
- account_status gets 'suspended' (#21), opportunity_status gets 'closed' (#22)
- opportunities.flag_reason: scam-word warning or hidden-after-reports note for admins (#63, #19)
- opportunity_reports table with report_reason / report_status enums (#19)
- announcements table, at most one active (#21)

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-08
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TZ = sa.DateTime(timezone=True)
NOW = sa.text("now()")

REPORT_REASON = postgresql.ENUM("fake_job", "asked_money", "wrong_info", "other", name="report_reason", create_type=False)
REPORT_STATUS = postgresql.ENUM("open", "dismissed", "action_taken", name="report_status", create_type=False)


def upgrade() -> None:
    # New enum values. PostgreSQL 12+ allows ADD VALUE inside the migration transaction.
    op.execute("ALTER TYPE account_status ADD VALUE IF NOT EXISTS 'suspended'")
    op.execute("ALTER TYPE opportunity_status ADD VALUE IF NOT EXISTS 'closed'")

    op.add_column("opportunities", sa.Column("flag_reason", sa.String(300), nullable=True))

    REPORT_REASON.create(op.get_bind(), checkfirst=True)
    REPORT_STATUS.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "opportunity_reports",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("opportunity_id", sa.Uuid(), nullable=False),
        sa.Column("reporter_id", sa.Uuid(), nullable=False),
        sa.Column("reason", REPORT_REASON, nullable=False),
        sa.Column("details", sa.String(1000), nullable=True),
        sa.Column("status", REPORT_STATUS, nullable=False, server_default="open"),
        sa.Column("resolved_by", sa.Uuid(), nullable=True),
        sa.Column("resolved_at", TZ, nullable=True),
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        sa.Column("updated_at", TZ, nullable=False, server_default=NOW),
        sa.ForeignKeyConstraint(
            ["opportunity_id"], ["opportunities.id"], ondelete="CASCADE",
            name="fk_opportunity_reports_opportunity_id_opportunities",
        ),
        sa.ForeignKeyConstraint(
            ["reporter_id"], ["users.id"], ondelete="CASCADE", name="fk_opportunity_reports_reporter_id_users"
        ),
        sa.ForeignKeyConstraint(
            ["resolved_by"], ["users.id"], ondelete="SET NULL", name="fk_opportunity_reports_resolved_by_users"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_opportunity_reports"),
        sa.UniqueConstraint("opportunity_id", "reporter_id", name="uq_opportunity_reports_opportunity_id_reporter_id"),
    )
    op.create_index(
        "ix_opportunity_reports_status_created_at_id",
        "opportunity_reports",
        ["status", sa.text("created_at DESC"), sa.text("id DESC")],
    )
    op.create_index(
        "ix_opportunity_reports_opportunity_id_status", "opportunity_reports", ["opportunity_id", "status"]
    )

    op.create_table(
        "announcements",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("message", sa.String(200), nullable=False),
        sa.Column("link", sa.String(300), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        sa.Column("updated_at", TZ, nullable=False, server_default=NOW),
        sa.ForeignKeyConstraint(
            ["created_by"], ["users.id"], ondelete="SET NULL", name="fk_announcements_created_by_users"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_announcements"),
    )
    op.create_index(
        "uq_announcements_one_active", "announcements", ["is_active"], unique=True,
        postgresql_where=sa.text("is_active"),
    )


def _drop_enum_value(type_name: str, keep: tuple[str, ...], uses: tuple[tuple[str, str, str | None], ...]) -> None:
    """PostgreSQL cannot remove an enum value, so the type is rebuilt without it.
    uses = (table, column, default) for every column of this type."""
    values = ", ".join(f"'{v}'" for v in keep)
    op.execute(f"ALTER TYPE {type_name} RENAME TO {type_name}_old")
    op.execute(f"CREATE TYPE {type_name} AS ENUM ({values})")
    for table, column, default in uses:
        if default is not None:
            op.execute(f"ALTER TABLE {table} ALTER COLUMN {column} DROP DEFAULT")
        op.execute(
            f"ALTER TABLE {table} ALTER COLUMN {column} TYPE {type_name} USING {column}::text::{type_name}"
        )
        if default is not None:
            op.execute(f"ALTER TABLE {table} ALTER COLUMN {column} SET DEFAULT '{default}'")
    op.execute(f"DROP TYPE {type_name}_old")


def downgrade() -> None:
    op.drop_index("uq_announcements_one_active", table_name="announcements")
    op.drop_table("announcements")
    op.drop_index("ix_opportunity_reports_opportunity_id_status", table_name="opportunity_reports")
    op.drop_index("ix_opportunity_reports_status_created_at_id", table_name="opportunity_reports")
    op.drop_table("opportunity_reports")
    REPORT_STATUS.drop(op.get_bind(), checkfirst=True)
    REPORT_REASON.drop(op.get_bind(), checkfirst=True)
    op.drop_column("opportunities", "flag_reason")

    # Map the removed values onto the closest old ones, then rebuild the types.
    op.execute("UPDATE opportunities SET status = 'expired' WHERE status = 'closed'")
    op.execute("UPDATE users SET status = 'rejected' WHERE status = 'suspended'")
    # The partial index and the check constraint compare status to a literal, so they are
    # recreated around the type change.
    op.drop_index("ix_opportunities_approved_created_at_id", table_name="opportunities")
    # 0001 created it as ck_opportunities_ck_opportunities_reject_reason_required (prefix applied twice);
    # drop whichever name exists and recreate it under the same 0001 name.
    op.execute("ALTER TABLE opportunities DROP CONSTRAINT IF EXISTS ck_opportunities_ck_opportunities_reject_reason_required")
    op.execute("ALTER TABLE opportunities DROP CONSTRAINT IF EXISTS ck_opportunities_reject_reason_required")
    _drop_enum_value(
        "opportunity_status", ("pending", "approved", "rejected", "expired"), (("opportunities", "status", "pending"),)
    )
    op.create_index(
        "ix_opportunities_approved_created_at_id",
        "opportunities",
        [sa.text("created_at DESC"), sa.text("id DESC")],
        postgresql_where=sa.text("status = 'approved'"),
    )
    op.execute(
        "ALTER TABLE opportunities ADD CONSTRAINT ck_opportunities_ck_opportunities_reject_reason_required "
        "CHECK (status <> 'rejected' OR reject_reason IS NOT NULL)"
    )
    _drop_enum_value("account_status", ("active", "pending_verification", "rejected"), (("users", "status", None),))
