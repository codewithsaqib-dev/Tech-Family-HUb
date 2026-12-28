"""career profile, uploads, endorsements, recommendations

#35 Career Profile (+ #11, #18, #23, #24, #54, #55, #56, #58, #59, #60, #61).

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TZ = sa.DateTime(timezone=True)
NOW = sa.text("now()")
EMPTY_LIST = sa.text("'[]'::jsonb")
EMPTY_OBJ = sa.text("'{}'::jsonb")


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        sa.Column("updated_at", TZ, nullable=False, server_default=NOW),
    ]


def upgrade() -> None:
    op.create_table(
        "uploads",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.String(30), nullable=False),
        sa.Column("is_public", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("content_type", sa.String(100), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("original_name", sa.String(200), nullable=False),
        sa.Column("stored_name", sa.String(80), nullable=False),
        *_timestamps(),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE", name="fk_uploads_owner_id_users"),
        sa.PrimaryKeyConstraint("id", name="pk_uploads"),
        sa.UniqueConstraint("stored_name", name="uq_uploads_stored_name"),
    )
    op.create_index("ix_uploads_owner_id_kind", "uploads", ["owner_id", "kind"])

    cols = [
        sa.Column("username", postgresql.CITEXT(), nullable=True),
        sa.Column("headline", sa.String(120), nullable=True),
        sa.Column("bio", sa.Text(), nullable=True),
        sa.Column("date_of_birth", sa.Date(), nullable=True),
        sa.Column("gender", sa.String(20), nullable=True),
        sa.Column("phone", sa.String(20), nullable=True),
        sa.Column("province", sa.String(80), nullable=True),
        sa.Column("district", sa.String(80), nullable=True),
        sa.Column("address", sa.String(200), nullable=True),
        sa.Column("avatar_id", sa.Uuid(), nullable=True),
        sa.Column("cv_id", sa.Uuid(), nullable=True),
        sa.Column("employment_status", sa.String(20), nullable=True),
        sa.Column("work_status", sa.String(20), nullable=False, server_default="not_looking"),
        sa.Column("skills", postgresql.JSONB(), nullable=False, server_default=EMPTY_LIST),
        sa.Column("languages", postgresql.JSONB(), nullable=False, server_default=EMPTY_LIST),
        sa.Column("extra_links", postgresql.JSONB(), nullable=False, server_default=EMPTY_LIST),
        sa.Column("freelance", postgresql.JSONB(), nullable=False, server_default=EMPTY_OBJ),
        sa.Column("resume_settings", postgresql.JSONB(), nullable=False, server_default=EMPTY_OBJ),
        sa.Column("is_public", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("show_in_directory", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("verified_at", TZ, nullable=True),
        sa.Column("verified_by", sa.Uuid(), nullable=True),
        sa.Column("spotlight_at", TZ, nullable=True),
        sa.Column("spotlight_note", sa.String(300), nullable=True),
    ]
    for c in cols:
        op.add_column("profiles", c)
    op.create_unique_constraint("uq_profiles_username", "profiles", ["username"])
    op.create_foreign_key("fk_profiles_avatar_id_uploads", "profiles", "uploads", ["avatar_id"], ["id"], ondelete="SET NULL")
    op.create_foreign_key("fk_profiles_cv_id_uploads", "profiles", "uploads", ["cv_id"], ["id"], ondelete="SET NULL")
    op.create_foreign_key("fk_profiles_verified_by_users", "profiles", "users", ["verified_by"], ["id"], ondelete="SET NULL")
    op.create_check_constraint("username_format", "profiles", "username ~ '^[a-z0-9][a-z0-9-]{2,29}$'")
    op.create_check_constraint(
        "gender_known", "profiles", "gender IS NULL OR gender IN ('male','female','other','prefer_not')"
    )
    op.create_check_constraint(
        "work_status_known", "profiles", "work_status IN ('open_to_work','hiring','freelance','not_looking')"
    )
    op.create_index(
        "ix_profiles_directory", "profiles", ["work_status"], postgresql_where=sa.text("show_in_directory")
    )
    op.create_index("ix_profiles_lower_institution", "profiles", [sa.text("lower(institution)")])

    op.create_table(
        "profile_entries",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("data", postgresql.JSONB(), nullable=False),
        sa.Column("file_id", sa.Uuid(), nullable=True),
        sa.Column("sort", sa.Integer(), nullable=False, server_default=sa.text("0")),
        *_timestamps(),
        sa.CheckConstraint(
            "kind IN ('education','certificate','experience','honor','project')",
            name="ck_profile_entries_kind_known",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE", name="fk_profile_entries_user_id_users"),
        sa.ForeignKeyConstraint(
            ["file_id"], ["uploads.id"], ondelete="SET NULL", name="fk_profile_entries_file_id_uploads"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_profile_entries"),
    )
    op.create_index("ix_profile_entries_user_id_kind_sort", "profile_entries", ["user_id", "kind", "sort"])

    op.create_table(
        "profile_views",
        sa.Column("profile_user_id", sa.Uuid(), nullable=False),
        sa.Column("viewer_key", sa.String(64), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.ForeignKeyConstraint(
            ["profile_user_id"], ["users.id"], ondelete="CASCADE", name="fk_profile_views_profile_user_id_users"
        ),
        sa.PrimaryKeyConstraint("profile_user_id", "viewer_key", "day", name="pk_profile_views"),
    )

    op.create_table(
        "endorsements",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("skill", sa.String(60), nullable=False),
        sa.Column("endorser_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE", name="fk_endorsements_user_id_users"),
        sa.ForeignKeyConstraint(
            ["endorser_id"], ["users.id"], ondelete="CASCADE", name="fk_endorsements_endorser_id_users"
        ),
        sa.PrimaryKeyConstraint("user_id", "skill", "endorser_id", name="pk_endorsements"),
    )

    op.create_table(
        "recommendations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("author_id", sa.Uuid(), nullable=False),
        sa.Column("relation", sa.String(80), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("status", sa.String(10), nullable=False, server_default="pending"),
        *_timestamps(),
        sa.CheckConstraint("status IN ('pending','approved','hidden')", name="ck_recommendations_status_known"),
        sa.CheckConstraint("char_length(body) BETWEEN 20 AND 1500", name="ck_recommendations_body_length"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE", name="fk_recommendations_user_id_users"),
        sa.ForeignKeyConstraint(
            ["author_id"], ["users.id"], ondelete="CASCADE", name="fk_recommendations_author_id_users"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_recommendations"),
    )
    op.create_index("ix_recommendations_user_id_status", "recommendations", ["user_id", "status"])


def downgrade() -> None:
    op.drop_table("recommendations")
    op.drop_table("endorsements")
    op.drop_table("profile_views")
    op.drop_table("profile_entries")
    op.drop_index("ix_profiles_lower_institution", table_name="profiles")
    op.drop_index("ix_profiles_directory", table_name="profiles")
    for name in ("work_status_known", "gender_known", "username_format"):
        op.drop_constraint(name, "profiles", type_="check")
    for fk in ("fk_profiles_verified_by_users", "fk_profiles_cv_id_uploads", "fk_profiles_avatar_id_uploads"):
        op.drop_constraint(fk, "profiles", type_="foreignkey")
    op.drop_constraint("uq_profiles_username", "profiles", type_="unique")
    for col in (
        "spotlight_note", "spotlight_at", "verified_by", "verified_at", "show_in_directory", "is_public",
        "resume_settings", "freelance", "extra_links", "languages", "skills", "work_status", "employment_status",
        "cv_id", "avatar_id", "address", "district", "province", "phone", "gender", "date_of_birth", "bio",
        "headline", "username",
    ):
        op.drop_column("profiles", col)
    op.drop_index("ix_uploads_owner_id_kind", table_name="uploads")
    op.drop_table("uploads")
