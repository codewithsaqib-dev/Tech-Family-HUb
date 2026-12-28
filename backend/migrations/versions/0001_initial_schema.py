"""initial schema

Full Tech Family Hub schema on PostgreSQL 16: enum types, 7 tables, constraints,
B-tree/GIN/partial indexes and the generated full-text search column.

Revision ID: 0001
Revises:
Create Date: 2026-12-06
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TZ = sa.DateTime(timezone=True)
NOW = sa.text("now()")

# ---- Enum types (values must match app/models/enums.py) ----
USER_ROLE = postgresql.ENUM(
    "student", "professional", "freelancer", "company", "client", "admin", name="user_role", create_type=False
)
ACCOUNT_STATUS = postgresql.ENUM("active", "pending_verification", "rejected", name="account_status", create_type=False)
EXPERIENCE_LEVEL = postgresql.ENUM("beginner", "intermediate", "expert", name="experience_level", create_type=False)
OPPORTUNITY_TYPE = postgresql.ENUM(
    "job", "internship", "freelance", "collaboration", name="opportunity_type", create_type=False
)
OPPORTUNITY_STATUS = postgresql.ENUM(
    "pending", "approved", "rejected", "expired", name="opportunity_status", create_type=False
)
FIELD_VALUES = (
    "software_engineering", "computer_science", "it", "ai", "data_science", "prompt_engineering", "deep_learning",
    "cloud_devops", "networking", "cybersecurity", "robotics_iot", "uiux_design", "web_mobile", "it_support",
)
LOOKING_FOR_VALUES = ("job", "internship", "learning", "collaboration", "clients", "mentoring", "hiring")
FIELD_KEY = postgresql.ENUM(*FIELD_VALUES, name="field_key", create_type=False)
ENUMS = (USER_ROLE, ACCOUNT_STATUS, EXPERIENCE_LEVEL, OPPORTUNITY_TYPE, OPPORTUNITY_STATUS, FIELD_KEY)


def _text_array(values: tuple[str, ...]) -> str:
    return "ARRAY[" + ", ".join(f"'{v}'" for v in values) + "]::text[]"


SEARCH_VECTOR_SQL = (
    "setweight(to_tsvector('simple'::regconfig, coalesce(title, '')), 'A') || "
    "setweight(to_tsvector('simple'::regconfig, coalesce(company_name, '')), 'B') || "
    "setweight(to_tsvector('simple'::regconfig, coalesce(description, '')), 'C')"
)


def upgrade() -> None:
    # Case-insensitive email type. Trusted extension: the database owner may create it
    # (the Docker init script already does, as superuser).
    op.execute("CREATE EXTENSION IF NOT EXISTS citext")

    bind = op.get_bind()
    for enum in ENUMS:
        enum.create(bind, checkfirst=True)

    # ---- users ----
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("email", postgresql.CITEXT(), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(100), nullable=False),
        sa.Column("role", USER_ROLE, nullable=False),
        sa.Column("status", ACCOUNT_STATUS, nullable=False),
        sa.Column("email_verified_at", TZ, nullable=True),
        sa.Column("last_login_at", TZ, nullable=True),
        sa.Column("created_at", TZ, server_default=NOW, nullable=False),
        sa.Column("updated_at", TZ, server_default=NOW, nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_users"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_status", "users", ["status"])
    op.create_index("ix_users_created_at_id", "users", ["created_at", "id"])
    op.create_index("ix_users_role_status_created_at_id", "users", ["role", "status", "created_at", "id"])

    # ---- profiles (1:1 users) ----
    op.create_table(
        "profiles",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("whatsapp", sa.String(20), nullable=True),
        sa.Column("city", sa.String(80), nullable=False),
        sa.Column("country", sa.String(56), server_default="Pakistan", nullable=False),
        sa.Column("institution", sa.String(120), nullable=True),
        sa.Column("fields", postgresql.ARRAY(sa.Text()), nullable=False),
        sa.Column("level", EXPERIENCE_LEVEL, nullable=False),
        sa.Column("linkedin_url", sa.String(300), nullable=True),
        sa.Column("github_url", sa.String(300), nullable=True),
        sa.Column("portfolio_url", sa.String(300), nullable=True),
        sa.Column("other_url", sa.String(300), nullable=True),
        sa.Column("looking_for", postgresql.ARRAY(sa.Text()), nullable=False),
        sa.Column("created_at", TZ, server_default=NOW, nullable=False),
        sa.Column("updated_at", TZ, server_default=NOW, nullable=False),
        sa.CheckConstraint(
            "linkedin_url IS NOT NULL OR github_url IS NOT NULL OR portfolio_url IS NOT NULL OR other_url IS NOT NULL",
            name="ck_profiles_at_least_one_link",
        ),
        sa.CheckConstraint(
            f"cardinality(fields) >= 1 AND fields <@ {_text_array(FIELD_VALUES)}", name="ck_profiles_fields_valid"
        ),
        sa.CheckConstraint(
            f"cardinality(looking_for) >= 1 AND looking_for <@ {_text_array(LOOKING_FOR_VALUES)}",
            name="ck_profiles_looking_for_valid",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_profiles_user_id_users", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", name="pk_profiles"),
    )
    op.create_index("ix_profiles_fields_gin", "profiles", ["fields"], postgresql_using="gin")
    op.create_index("ix_profiles_lower_city", "profiles", [sa.text("lower(city)")])

    # ---- opportunities ----
    op.create_table(
        "opportunities",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("company_name", sa.String(120), nullable=False),
        sa.Column("type", OPPORTUNITY_TYPE, nullable=False),
        sa.Column("field", FIELD_KEY, nullable=False),
        sa.Column("location", sa.String(100), nullable=False),
        sa.Column("is_remote", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("apply_link", sa.String(300), nullable=False),
        sa.Column("deadline", sa.Date(), nullable=True),
        sa.Column("contact_person", sa.String(100), nullable=False),
        sa.Column("contact_email", sa.String(254), nullable=False),
        sa.Column("contact_phone", sa.String(20), nullable=True),
        sa.Column("status", OPPORTUNITY_STATUS, server_default="pending", nullable=False),
        sa.Column("reject_reason", sa.String(500), nullable=True),
        sa.Column("reviewed_at", TZ, nullable=True),
        sa.Column("posted_by", sa.Uuid(), nullable=False),
        sa.Column("approved_by", sa.Uuid(), nullable=True),
        sa.Column(
            "search_vector", postgresql.TSVECTOR(), sa.Computed(SEARCH_VECTOR_SQL, persisted=True), nullable=False
        ),
        sa.Column("created_at", TZ, server_default=NOW, nullable=False),
        sa.Column("updated_at", TZ, server_default=NOW, nullable=False),
        sa.CheckConstraint(
            "status <> 'rejected' OR reject_reason IS NOT NULL", name="ck_opportunities_reject_reason_required"
        ),
        sa.CheckConstraint("char_length(description) BETWEEN 20 AND 5000", name="ck_opportunities_description_length"),
        sa.ForeignKeyConstraint(
            ["posted_by"], ["users.id"], name="fk_opportunities_posted_by_users", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["approved_by"], ["users.id"], name="fk_opportunities_approved_by_users", ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_opportunities"),
    )
    op.create_index("ix_opportunities_type", "opportunities", ["type"])
    op.create_index("ix_opportunities_field", "opportunities", ["field"])
    op.create_index("ix_opportunities_deadline", "opportunities", ["deadline"])
    op.create_index(
        "ix_opportunities_status_created_at_id",
        "opportunities",
        ["status", sa.text("created_at DESC"), sa.text("id DESC")],
    )
    op.create_index(
        "ix_opportunities_approved_created_at_id",
        "opportunities",
        [sa.text("created_at DESC"), sa.text("id DESC")],
        postgresql_where=sa.text("status = 'approved'"),
    )
    op.create_index("ix_opportunities_posted_by_created_at", "opportunities", ["posted_by", sa.text("created_at DESC")])
    op.create_index("ix_opportunities_search_vector", "opportunities", ["search_vector"], postgresql_using="gin")

    # ---- saved_opportunities ----
    op.create_table(
        "saved_opportunities",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("opportunity_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", TZ, server_default=NOW, nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_saved_opportunities_user_id_users", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["opportunity_id"], ["opportunities.id"],
            name="fk_saved_opportunities_opportunity_id_opportunities", ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "opportunity_id", name="pk_saved_opportunities"),
    )
    op.create_index(
        "ix_saved_opportunities_user_id_created_at",
        "saved_opportunities",
        ["user_id", sa.text("created_at DESC"), sa.text("opportunity_id DESC")],
    )
    op.create_index("ix_saved_opportunities_opportunity_id", "saved_opportunities", ["opportunity_id"])

    # ---- application_clicks ----
    op.create_table(
        "application_clicks",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("opportunity_id", sa.Uuid(), nullable=False),
        sa.Column("clicked_at", TZ, server_default=NOW, nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_application_clicks_user_id_users", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["opportunity_id"], ["opportunities.id"],
            name="fk_application_clicks_opportunity_id_opportunities", ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "opportunity_id", name="pk_application_clicks"),
    )
    op.create_index(
        "ix_application_clicks_user_id_clicked_at",
        "application_clicks",
        ["user_id", sa.text("clicked_at DESC"), sa.text("opportunity_id DESC")],
    )
    op.create_index("ix_application_clicks_opportunity_id", "application_clicks", ["opportunity_id"])

    # ---- contact_messages ----
    op.create_table(
        "contact_messages",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("email", sa.String(254), nullable=False),
        sa.Column("subject", sa.String(150), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("handled", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("created_at", TZ, server_default=NOW, nullable=False),
        sa.Column("updated_at", TZ, server_default=NOW, nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_contact_messages"),
    )
    op.create_index("ix_contact_messages_created_at_id", "contact_messages", ["created_at", "id"])

    # ---- refresh_tokens ----
    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("created_at", TZ, server_default=NOW, nullable=False),
        sa.Column("expires_at", TZ, nullable=False),
        sa.Column("revoked_at", TZ, nullable=True),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_refresh_tokens_user_id_users", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_refresh_tokens"),
    )
    op.create_index("ix_refresh_tokens_token_hash", "refresh_tokens", ["token_hash"], unique=True)
    op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"])
    op.create_index("ix_refresh_tokens_expires_at", "refresh_tokens", ["expires_at"])


def downgrade() -> None:
    # Dropping a table drops its indexes and constraints.
    for table in (
        "refresh_tokens", "contact_messages", "application_clicks", "saved_opportunities",
        "opportunities", "profiles", "users",
    ):
        op.drop_table(table)
    bind = op.get_bind()
    for enum in reversed(ENUMS):
        enum.drop(bind, checkfirst=True)
    # The citext extension is left in place (it may be shared and needs no clean-up).
