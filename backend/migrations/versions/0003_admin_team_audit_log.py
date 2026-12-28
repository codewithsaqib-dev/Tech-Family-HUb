"""admin team permissions and audit log

#9: users.is_super_admin + users.admin_permissions (existing admins become Super Admins).
#108: admin_actions audit log.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TZ = sa.DateTime(timezone=True)
NOW = sa.text("now()")


def upgrade() -> None:
    op.add_column("users", sa.Column("is_super_admin", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column(
        "users",
        sa.Column(
            "admin_permissions", postgresql.ARRAY(sa.Text()), nullable=False, server_default=sa.text("'{}'::text[]")
        ),
    )
    op.create_check_constraint(
        "admin_permissions_known",
        "users",
        "admin_permissions <@ ARRAY['opportunities','companies','members','export','reports','messages',"
        "'announcements']::text[]",
    )
    # Whoever is admin today (the founder account from the seed script) becomes the Super Admin.
    op.execute("UPDATE users SET is_super_admin = true WHERE role = 'admin'")

    op.create_table(
        "admin_actions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("admin_id", sa.Uuid(), nullable=True),
        sa.Column("admin_name", sa.String(100), nullable=False),
        sa.Column("action", sa.String(50), nullable=False),
        sa.Column("target_type", sa.String(30), nullable=False),
        sa.Column("target_id", sa.Uuid(), nullable=True),
        sa.Column("summary", sa.String(300), nullable=False),
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        sa.Column("updated_at", TZ, nullable=False, server_default=NOW),
        sa.ForeignKeyConstraint(["admin_id"], ["users.id"], ondelete="SET NULL", name="fk_admin_actions_admin_id_users"),
        sa.PrimaryKeyConstraint("id", name="pk_admin_actions"),
    )
    op.create_index("ix_admin_actions_created_at_id", "admin_actions", [sa.text("created_at DESC"), sa.text("id DESC")])
    op.create_index(
        "ix_admin_actions_admin_id_created_at", "admin_actions", ["admin_id", sa.text("created_at DESC")]
    )


def downgrade() -> None:
    op.drop_index("ix_admin_actions_admin_id_created_at", table_name="admin_actions")
    op.drop_index("ix_admin_actions_created_at_id", table_name="admin_actions")
    op.drop_table("admin_actions")
    op.drop_constraint("admin_permissions_known", "users", type_="check")
    op.drop_column("users", "admin_permissions")
    op.drop_column("users", "is_super_admin")
