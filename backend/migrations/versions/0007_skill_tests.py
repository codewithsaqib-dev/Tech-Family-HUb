"""skill tests (#43) and two new admin permissions (community, content)

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TZ = sa.DateTime(timezone=True)
NOW = sa.text("now()")
OLD = "'opportunities','companies','members','export','reports','messages','announcements'"
NEW = OLD + ",'community','content'"


def _ts() -> list[sa.Column]:
    return [
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        sa.Column("updated_at", TZ, nullable=False, server_default=NOW),
    ]


def _fk(table: str, col: str, ref: str, ondelete: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint([col], [f"{ref}.id"], ondelete=ondelete, name=f"fk_{table}_{col}_{ref}")


def upgrade() -> None:
    op.drop_constraint("admin_permissions_known", "users", type_="check")
    op.create_check_constraint("admin_permissions_known", "users", f"admin_permissions <@ ARRAY[{NEW}]::text[]")

    op.create_table(
        "skill_tests",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("creator_id", sa.Uuid(), nullable=True),
        sa.Column("creator_kind", sa.String(15), nullable=False),
        sa.Column("creator_label", sa.String(120), nullable=False),
        sa.Column("company_id", sa.Uuid(), nullable=True),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("skill", sa.String(60), nullable=False),
        sa.Column("level", sa.String(15), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("time_limit_min", sa.Integer(), nullable=False),
        sa.Column("pass_mark", sa.Integer(), nullable=False, server_default=sa.text("70")),
        sa.Column("questions", postgresql.JSONB(), nullable=False),
        sa.Column("status", sa.String(10), nullable=False, server_default="pending"),
        sa.Column("reject_reason", sa.String(500), nullable=True),
        sa.Column("reviewed_by", sa.Uuid(), nullable=True),
        *_ts(),
        sa.CheckConstraint("creator_kind IN ('website','company','professional')", name="creator_kind_known"),
        sa.CheckConstraint("level IN ('beginner','intermediate','advanced')", name="level_known"),
        sa.CheckConstraint("status IN ('pending','approved','rejected')", name="status_known"),
        sa.CheckConstraint("pass_mark BETWEEN 40 AND 100", name="pass_mark_range"),
        sa.CheckConstraint("time_limit_min BETWEEN 5 AND 120", name="time_limit_range"),
        _fk("skill_tests", "creator_id", "users", "SET NULL"),
        _fk("skill_tests", "company_id", "users", "CASCADE"),
        _fk("skill_tests", "reviewed_by", "users", "SET NULL"),
        sa.PrimaryKeyConstraint("id", name="pk_skill_tests"),
    )
    op.create_index("ix_skill_tests_status_skill", "skill_tests", ["status", "skill"])

    op.create_table(
        "test_attempts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("test_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("deadline_at", TZ, nullable=False),
        sa.Column("question_order", postgresql.JSONB(), nullable=False),
        sa.Column("option_orders", postgresql.JSONB(), nullable=False),
        sa.Column("answers", postgresql.JSONB(), nullable=True),
        sa.Column("submitted_at", TZ, nullable=True),
        sa.Column("score", sa.Integer(), nullable=True),
        sa.Column("passed", sa.Boolean(), nullable=True),
        *_ts(),
        _fk("test_attempts", "test_id", "skill_tests", "CASCADE"),
        _fk("test_attempts", "user_id", "users", "CASCADE"),
        sa.PrimaryKeyConstraint("id", name="pk_test_attempts"),
    )
    op.create_index("ix_test_attempts_user_id_test_id", "test_attempts", ["user_id", "test_id"])
    op.create_foreign_key("fk_opportunities_test_id_skill_tests", "opportunities", "skill_tests", ["test_id"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    op.drop_constraint("fk_opportunities_test_id_skill_tests", "opportunities", type_="foreignkey")
    op.drop_table("test_attempts")
    op.drop_table("skill_tests")
    op.execute("UPDATE users SET admin_permissions = array_remove(array_remove(admin_permissions, 'community'), 'content')")
    op.drop_constraint("admin_permissions_known", "users", type_="check")
    op.create_check_constraint("admin_permissions_known", "users", f"admin_permissions <@ ARRAY[{OLD}]::text[]")
