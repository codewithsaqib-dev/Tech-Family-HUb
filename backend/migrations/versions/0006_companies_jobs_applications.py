"""company profiles, recruiters, follows, watch list, job extras, applications, saved searches

#40 #32 #105 #101 #57 #74 #131 #37 #104 #66 #43 #71 #69 #65 #102 #103 #68

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TZ = sa.DateTime(timezone=True)
NOW = sa.text("now()")
NEW_TYPES = ("scholarship", "competition", "fellowship", "open_source", "hiring_drive")


def _ts() -> list[sa.Column]:
    return [
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        sa.Column("updated_at", TZ, nullable=False, server_default=NOW),
    ]


def _fk(table: str, col: str, ref: str, ondelete: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint([col], [f"{ref}.id"], ondelete=ondelete, name=f"fk_{table}_{col}_{ref}")


def upgrade() -> None:
    for value in NEW_TYPES:
        op.execute(f"ALTER TYPE opportunity_type ADD VALUE IF NOT EXISTS '{value}'")

    # ---- users: recruiters (#101) ----
    op.add_column("users", sa.Column("company_owner_id", sa.Uuid(), nullable=True))
    op.create_foreign_key("fk_users_company_owner_id_users", "users", "users", ["company_owner_id"], ["id"], ondelete="CASCADE")

    # ---- opportunities ----
    cols = [
        sa.Column("company_id", sa.Uuid(), nullable=True),
        sa.Column("work_mode", sa.String(10), nullable=False, server_default="onsite"),
        sa.Column("salary_min", sa.Integer(), nullable=True),
        sa.Column("salary_max", sa.Integer(), nullable=True),
        sa.Column("salary_currency", sa.String(5), nullable=False, server_default="PKR"),
        sa.Column("salary_negotiable", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("hiring_process", sa.String(20), nullable=False, server_default="none"),
        sa.Column("interview_mode", sa.String(10), nullable=True),
        sa.Column("test_id", sa.Uuid(), nullable=True),
        sa.Column("is_abroad", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("pinned_at", TZ, nullable=True),
    ]
    for c in cols:
        op.add_column("opportunities", c)
    op.execute("UPDATE opportunities SET company_id = posted_by, work_mode = CASE WHEN is_remote THEN 'remote' ELSE 'onsite' END")
    op.create_foreign_key("fk_opportunities_company_id_users", "opportunities", "users", ["company_id"], ["id"], ondelete="CASCADE")
    op.create_index("ix_opportunities_company_id_created_at", "opportunities", ["company_id", sa.text("created_at DESC")])
    op.create_check_constraint("work_mode_known", "opportunities", "work_mode IN ('onsite','remote','hybrid')")
    op.create_check_constraint(
        "hiring_process_known", "opportunities", "hiring_process IN ('none','test','interview','test_and_interview')"
    )
    op.create_check_constraint(
        "salary_range_order", "opportunities", "salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max"
    )

    # ---- company profiles (#40) ----
    op.create_table(
        "company_profiles",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("slug", postgresql.CITEXT(), nullable=True),
        sa.Column("company_name", sa.String(120), nullable=True),
        sa.Column("logo_id", sa.Uuid(), nullable=True),
        sa.Column("about", sa.Text(), nullable=True),
        sa.Column("founded_year", sa.Integer(), nullable=True),
        sa.Column("fields", postgresql.ARRAY(sa.Text()), nullable=False, server_default=sa.text("'{}'::text[]")),
        sa.Column("services", postgresql.ARRAY(sa.Text()), nullable=False, server_default=sa.text("'{}'::text[]")),
        sa.Column("team_size", sa.String(10), nullable=True),
        sa.Column("country", sa.String(56), nullable=True),
        sa.Column("province", sa.String(80), nullable=True),
        sa.Column("city", sa.String(80), nullable=True),
        sa.Column("address", sa.String(200), nullable=True),
        sa.Column("work_mode", sa.String(10), nullable=True),
        sa.Column("website", sa.String(300), nullable=True),
        sa.Column("official_email", sa.String(254), nullable=True),
        sa.Column("office_phone", sa.String(20), nullable=True),
        sa.Column("linkedin_page", sa.String(300), nullable=True),
        sa.Column("registration_type", sa.String(10), nullable=True),
        sa.Column("registration_number", sa.String(60), nullable=True),
        sa.Column("registration_doc_id", sa.Uuid(), nullable=True),
        sa.Column("contact", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("authorization_letter_id", sa.Uuid(), nullable=True),
        sa.Column("office_photo_ids", postgresql.ARRAY(sa.Uuid()), nullable=False, server_default=sa.text("'{}'::uuid[]")),
        sa.Column("show_office_photos", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("maps_url", sa.String(500), nullable=True),
        sa.Column("socials", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("hiring_roles", postgresql.ARRAY(sa.Text()), nullable=False, server_default=sa.text("'{}'::text[]")),
        sa.Column("offers_internships", sa.Boolean(), nullable=True),
        sa.Column("culture", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("submitted_at", TZ, nullable=True),
        sa.Column("verification", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        *_ts(),
        sa.CheckConstraint("slug ~ '^[a-z0-9][a-z0-9-]{2,59}$'", name="slug_format"),
        sa.CheckConstraint("team_size IS NULL OR team_size IN ('1-10','11-50','51-200','200+')", name="team_size_known"),
        sa.CheckConstraint("work_mode IS NULL OR work_mode IN ('onsite','remote','hybrid')", name="work_mode_known"),
        sa.CheckConstraint(
            "registration_type IS NULL OR registration_type IN ('secp','ntn','pseb','foreign')",
            name="registration_type_known",
        ),
        _fk("company_profiles", "user_id", "users", "CASCADE"),
        sa.ForeignKeyConstraint(["logo_id"], ["uploads.id"], ondelete="SET NULL", name="fk_company_profiles_logo_id_uploads"),
        sa.ForeignKeyConstraint(
            ["registration_doc_id"], ["uploads.id"], ondelete="SET NULL", name="fk_company_profiles_registration_doc_id_uploads"
        ),
        sa.ForeignKeyConstraint(
            ["authorization_letter_id"], ["uploads.id"], ondelete="SET NULL",
            name="fk_company_profiles_authorization_letter_id_uploads",
        ),
        sa.PrimaryKeyConstraint("user_id", name="pk_company_profiles"),
        sa.UniqueConstraint("slug", name="uq_company_profiles_slug"),
    )

    op.create_table(
        "follows",
        sa.Column("follower_id", sa.Uuid(), nullable=False),
        sa.Column("target_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        sa.CheckConstraint("follower_id <> target_id", name="not_self"),
        _fk("follows", "follower_id", "users", "CASCADE"),
        _fk("follows", "target_id", "users", "CASCADE"),
        sa.PrimaryKeyConstraint("follower_id", "target_id", name="pk_follows"),
    )
    op.create_index("ix_follows_target_id", "follows", ["target_id"])

    op.create_table(
        "watchlist_entries",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.String(15), nullable=False),
        sa.Column("value", sa.String(254), nullable=False),
        sa.Column("note", sa.String(500), nullable=True),
        sa.Column("added_by", sa.Uuid(), nullable=True),
        *_ts(),
        sa.CheckConstraint("kind IN ('email','phone','name','domain','registration')", name="kind_known"),
        _fk("watchlist_entries", "added_by", "users", "SET NULL"),
        sa.PrimaryKeyConstraint("id", name="pk_watchlist_entries"),
    )
    op.create_index("ix_watchlist_entries_kind_value", "watchlist_entries", ["kind", "value"], unique=True)

    # ---- applications (#65) ----
    op.create_table(
        "applications",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("opportunity_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("status", sa.String(15), nullable=False, server_default="applied"),
        sa.Column("message", sa.String(2000), nullable=True),
        sa.Column("cv_id", sa.Uuid(), nullable=True),
        sa.Column("test_score", sa.Integer(), nullable=True),
        sa.Column("interview", postgresql.JSONB(), nullable=True),
        sa.Column("status_changed_at", TZ, nullable=True),
        *_ts(),
        sa.CheckConstraint(
            "status IN ('applied','test_taken','shortlisted','interview','offer','selected','rejected','withdrawn')",
            name="status_known",
        ),
        _fk("applications", "opportunity_id", "opportunities", "CASCADE"),
        _fk("applications", "user_id", "users", "CASCADE"),
        sa.ForeignKeyConstraint(["cv_id"], ["uploads.id"], ondelete="SET NULL", name="fk_applications_cv_id_uploads"),
        sa.PrimaryKeyConstraint("id", name="pk_applications"),
        sa.UniqueConstraint("opportunity_id", "user_id", name="uq_applications_opportunity_user"),
    )
    op.create_index("ix_applications_user_id_created_at", "applications", ["user_id", sa.text("created_at DESC")])
    op.create_index("ix_applications_opportunity_id_status", "applications", ["opportunity_id", "status"])
    # Earlier "Apply" clicks become tracked applications.
    op.execute(
        "INSERT INTO applications (id, opportunity_id, user_id, status, created_at, updated_at) "
        "SELECT gen_random_uuid(), opportunity_id, user_id, 'applied', clicked_at, clicked_at FROM application_clicks "
        "ON CONFLICT DO NOTHING"
    )

    op.create_table(
        "talent_shortlist",
        sa.Column("company_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", TZ, nullable=False, server_default=NOW),
        _fk("talent_shortlist", "company_id", "users", "CASCADE"),
        _fk("talent_shortlist", "candidate_id", "users", "CASCADE"),
        sa.PrimaryKeyConstraint("company_id", "candidate_id", name="pk_talent_shortlist"),
    )
    op.create_table(
        "candidate_notes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("company_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("author_id", sa.Uuid(), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        *_ts(),
        sa.CheckConstraint("char_length(body) BETWEEN 1 AND 2000", name="body_length"),
        _fk("candidate_notes", "company_id", "users", "CASCADE"),
        _fk("candidate_notes", "candidate_id", "users", "CASCADE"),
        _fk("candidate_notes", "author_id", "users", "SET NULL"),
        sa.PrimaryKeyConstraint("id", name="pk_candidate_notes"),
    )
    op.create_index("ix_candidate_notes_company_candidate", "candidate_notes", ["company_id", "candidate_id"])
    op.create_table(
        "saved_searches",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("query", postgresql.JSONB(), nullable=False),
        sa.Column("notify", sa.Boolean(), nullable=False, server_default=sa.true()),
        *_ts(),
        _fk("saved_searches", "user_id", "users", "CASCADE"),
        sa.PrimaryKeyConstraint("id", name="pk_saved_searches"),
    )
    op.create_index("ix_saved_searches_notify", "saved_searches", ["notify"])


def downgrade() -> None:
    for t in ("saved_searches", "candidate_notes", "talent_shortlist", "applications", "watchlist_entries", "follows", "company_profiles"):
        op.drop_table(t)
    for name in ("salary_range_order", "hiring_process_known", "work_mode_known"):
        op.drop_constraint(name, "opportunities", type_="check")
    op.drop_index("ix_opportunities_company_id_created_at", table_name="opportunities")
    op.drop_constraint("fk_opportunities_company_id_users", "opportunities", type_="foreignkey")
    for col in ("pinned_at", "is_abroad", "test_id", "interview_mode", "hiring_process", "salary_negotiable",
                "salary_currency", "salary_max", "salary_min", "work_mode", "company_id"):
        op.drop_column("opportunities", col)
    op.drop_constraint("fk_users_company_owner_id_users", "users", type_="foreignkey")
    op.drop_column("users", "company_owner_id")
    # Enum values cannot be dropped in PostgreSQL: rebuild the type without the new values.
    op.execute("DELETE FROM opportunities WHERE type::text IN ('scholarship','competition','fellowship','open_source','hiring_drive')")
    op.execute("ALTER TYPE opportunity_type RENAME TO opportunity_type_old")
    op.execute("CREATE TYPE opportunity_type AS ENUM ('job','internship','freelance','collaboration')")
    op.execute("ALTER TABLE opportunities ALTER COLUMN type TYPE opportunity_type USING type::text::opportunity_type")
    op.execute("DROP TYPE opportunity_type_old")
