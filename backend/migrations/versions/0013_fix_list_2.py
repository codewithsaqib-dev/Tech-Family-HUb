"""Fix List 2: roles and permissions, ticker announcements, sign-up changes, company follow-up, job level,
events map fields, interview experiences, internship certificates and daily streaks.

Revision ID: 0013
Revises: 0012
Create Date: 2026-12-13 10:00:00+00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0013"
down_revision: str | None = "0012"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# The Phase 2 tick boxes become exact permissions (same as app/core/permissions.py LEGACY_ADMIN_MAP, copied here so
# this migration never changes when the app does).
OPP = ["opportunities.view", "opportunities.approve", "opportunities.reject", "opportunities.edit",
       "opportunities.delete", "opportunities.feature", "opportunities.bulk"]
LEGACY = {
    "opportunities": OPP,
    "companies": ["companies.view", "companies.verify", "companies.reject", "companies.suspend",
                  "companies.follow_up", "companies.watchlist"],
    "members": ["members.view", "members.suspend", "members.reactivate", "members.verify"],
    "export": ["members.export", "opportunities.export"],
    "reports": ["reports.view", "reports.act"],
    "messages": ["messages.view", "messages.reply"],
    "announcements": ["announcements.manage"],
    "community": ["community.view", "community.moderate", "community.tests", "community.mentors",
                  "community.ambassadors", "community.polls"],
    "content": ["content.view", "content.edit", "content.delete", "content.site", "events.view", "events.manage",
                "events.checkin"],
}
COMPANY_ALL = ["jobs.post", "jobs.edit", "jobs.delete", "applicants.view", "messages.reply", "tests.manage",
               "talent.view", "profile.view", "profile.edit", "analytics.view", "certificates.issue"]


def _arr(values: list[str]) -> str:
    return "ARRAY[" + ", ".join(f"'{v}'" for v in values) + "]::text[]"


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    ]


def upgrade() -> None:
    # ---- #2 / #17 roles and permissions ----
    op.create_table(
        "staff_roles",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("scope", sa.String(length=10), nullable=False),
        sa.Column("company_id", sa.Uuid(), nullable=True),
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.Column("permissions", postgresql.ARRAY(sa.Text()), server_default=sa.text("'{}'::text[]"), nullable=False),
        *_timestamps(),
        sa.CheckConstraint("scope IN ('admin','company')", name=op.f("ck_staff_roles_scope_known")),
        sa.CheckConstraint("(scope = 'admin') = (company_id IS NULL)", name=op.f("ck_staff_roles_company_for_company_roles")),
        sa.ForeignKeyConstraint(["company_id"], ["users.id"], name=op.f("fk_staff_roles_company_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_staff_roles")),
    )
    op.create_index(
        "uq_staff_roles_team_name",
        "staff_roles",
        ["scope", sa.text("coalesce(company_id, '00000000-0000-0000-0000-000000000000'::uuid)"), sa.text("lower(name)")],
        unique=True,
    )
    op.execute("ALTER TABLE users DROP CONSTRAINT IF EXISTS ck_users_admin_permissions_known")
    op.add_column("users", sa.Column("staff_role_id", sa.Uuid(), nullable=True))
    op.add_column("users", sa.Column("role_title", sa.String(length=60), nullable=True))
    op.add_column(
        "users",
        sa.Column("extra_permissions", postgresql.ARRAY(sa.Text()), server_default=sa.text("'{}'::text[]"), nullable=False),
    )
    op.create_foreign_key(
        op.f("fk_users_staff_role_id_staff_roles"), "users", "staff_roles", ["staff_role_id"], ["id"], ondelete="SET NULL"
    )
    # Existing admins keep exactly what they could do: each old tick box becomes all the actions in that area.
    for old, new in LEGACY.items():
        op.execute(
            f"UPDATE users SET extra_permissions = extra_permissions || {_arr(new)} "
            f"WHERE role = 'admin' AND NOT is_super_admin AND '{old}' = ANY(admin_permissions)"
        )
    op.execute(
        "UPDATE users SET extra_permissions = ARRAY(SELECT DISTINCT unnest(extra_permissions) ORDER BY 1), "
        "admin_permissions = ARRAY(SELECT DISTINCT unnest(extra_permissions) ORDER BY 1), role_title = 'Admin' "
        "WHERE role = 'admin' AND NOT is_super_admin"
    )
    op.execute("UPDATE users SET role_title = 'Super Admin', admin_permissions = '{}' WHERE role = 'admin' AND is_super_admin")
    # Existing recruiters keep every right they had: a "Recruiter" role with everything, one per company.
    op.execute(
        "INSERT INTO staff_roles (id, scope, company_id, name, permissions) "
        f"SELECT gen_random_uuid(), 'company', o.id, 'Recruiter', {_arr(COMPANY_ALL)} "
        "FROM users o WHERE EXISTS (SELECT 1 FROM users r WHERE r.company_owner_id = o.id)"
    )
    op.execute(
        f"UPDATE users r SET staff_role_id = sr.id, role_title = 'Recruiter', admin_permissions = {_arr(COMPANY_ALL)} "
        "FROM staff_roles sr WHERE sr.scope = 'company' AND sr.company_id = r.company_owner_id"
    )

    # ---- #9 several announcements at once (news ticker) ----
    op.drop_index("uq_announcements_one_active", table_name="announcements")
    op.create_index(
        "ix_announcements_active", "announcements", ["created_at"], postgresql_where=sa.text("is_active")
    )

    # ---- #15 sign-up: level is per job now; companies don't answer "I'm looking for" ----
    op.alter_column("profiles", "level", nullable=True)
    op.execute("ALTER TABLE profiles DROP CONSTRAINT IF EXISTS ck_profiles_ck_profiles_looking_for_valid")
    op.execute("ALTER TABLE profiles DROP CONSTRAINT IF EXISTS ck_profiles_looking_for_valid")
    op.create_check_constraint(
        "looking_for_valid",
        "profiles",
        "looking_for <@ ARRAY['job','internship','learning','collaboration','clients','mentoring','hiring']::text[]",
    )
    op.add_column("opportunities", sa.Column("level", sa.String(length=15), nullable=True))
    op.create_check_constraint(
        "level_known", "opportunities", "level IS NULL OR level IN ('intern','beginner','intermediate','expert')"
    )

    # ---- #18 following up companies that have not finished their profile ----
    op.add_column("company_profiles", sa.Column("last_contacted_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("company_profiles", sa.Column("follow_up_note", sa.String(length=500), nullable=True))

    # ---- #27 events map: outside events and the field ----
    op.add_column("events", sa.Column("organizer", sa.String(length=120), nullable=True))
    op.add_column("events", sa.Column("external_url", sa.String(length=300), nullable=True))
    op.add_column("events", sa.Column("field", sa.String(length=30), nullable=True))

    # ---- #23 interview experiences ----
    op.create_table(
        "interview_experiences",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("author_id", sa.Uuid(), nullable=False),
        sa.Column("company_id", sa.Uuid(), nullable=True),
        sa.Column("company_name", sa.String(length=120), nullable=False),
        sa.Column("role", sa.String(length=120), nullable=False),
        sa.Column("city", sa.String(length=80), nullable=True),
        sa.Column("rounds", sa.Integer(), nullable=False),
        sa.Column("questions", sa.Text(), nullable=False),
        sa.Column("experience", sa.Text(), nullable=False),
        sa.Column("duration", sa.String(length=60), nullable=True),
        sa.Column("difficulty", sa.String(length=10), server_default="medium", nullable=False),
        sa.Column("result", sa.String(length=10), nullable=False),
        sa.Column("interview_month", sa.Date(), nullable=True),
        sa.Column("anonymous", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("status", sa.String(length=10), server_default="pending", nullable=False),
        sa.Column("reject_reason", sa.String(length=300), nullable=True),
        sa.Column("reviewed_by", sa.Uuid(), nullable=True),
        *_timestamps(),
        sa.CheckConstraint("rounds BETWEEN 1 AND 15", name=op.f("ck_interview_experiences_rounds_range")),
        sa.CheckConstraint("difficulty IN ('easy','medium','hard')", name=op.f("ck_interview_experiences_difficulty_known")),
        sa.CheckConstraint("result IN ('offer','no_offer','waiting','declined')", name=op.f("ck_interview_experiences_result_known")),
        sa.CheckConstraint("status IN ('pending','published','rejected')", name=op.f("ck_interview_experiences_status_known")),
        sa.ForeignKeyConstraint(["author_id"], ["users.id"], name=op.f("fk_interview_experiences_author_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["company_id"], ["users.id"], name=op.f("fk_interview_experiences_company_id_users"), ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["reviewed_by"], ["users.id"], name=op.f("fk_interview_experiences_reviewed_by_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_interview_experiences")),
    )
    op.create_index("ix_interview_experiences_status_created_at", "interview_experiences", ["status", sa.text("created_at DESC")])
    op.create_index("ix_interview_experiences_company_id", "interview_experiences", ["company_id"])
    op.create_index("ix_interview_experiences_author_id", "interview_experiences", ["author_id"])

    # ---- #24 internship certificates ----
    op.create_table(
        "internship_certificates",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("code", sa.String(length=16), nullable=False),
        sa.Column("company_id", sa.Uuid(), nullable=False),
        sa.Column("company_name", sa.String(length=120), nullable=False),
        sa.Column("intern_id", sa.Uuid(), nullable=True),
        sa.Column("intern_name", sa.String(length=100), nullable=False),
        sa.Column("role", sa.String(length=120), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("note", sa.String(length=300), nullable=True),
        sa.Column("signed_by", sa.String(length=100), nullable=False),
        sa.Column("issued_by", sa.Uuid(), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
        sa.CheckConstraint("end_date >= start_date", name=op.f("ck_internship_certificates_dates_order")),
        sa.ForeignKeyConstraint(["company_id"], ["users.id"], name=op.f("fk_internship_certificates_company_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["intern_id"], ["users.id"], name=op.f("fk_internship_certificates_intern_id_users"), ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["issued_by"], ["users.id"], name=op.f("fk_internship_certificates_issued_by_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_internship_certificates")),
        sa.UniqueConstraint("code", name=op.f("uq_internship_certificates_code")),
    )
    op.create_index("ix_internship_certificates_company_id", "internship_certificates", ["company_id", sa.text("created_at DESC")])
    op.create_index("ix_internship_certificates_intern_id", "internship_certificates", ["intern_id"])

    # ---- #26 daily streak ----
    op.create_table(
        "daily_activity",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("actions", sa.Integer(), server_default="1", nullable=False),
        sa.Column("kinds", sa.String(length=200), server_default="", nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_daily_activity_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "day", name="pk_daily_activity"),
    )


def downgrade() -> None:
    op.drop_table("daily_activity")
    op.drop_index("ix_internship_certificates_intern_id", table_name="internship_certificates")
    op.drop_index("ix_internship_certificates_company_id", table_name="internship_certificates")
    op.drop_table("internship_certificates")
    op.drop_index("ix_interview_experiences_author_id", table_name="interview_experiences")
    op.drop_index("ix_interview_experiences_company_id", table_name="interview_experiences")
    op.drop_index("ix_interview_experiences_status_created_at", table_name="interview_experiences")
    op.drop_table("interview_experiences")
    op.drop_column("events", "field")
    op.drop_column("events", "external_url")
    op.drop_column("events", "organizer")
    op.drop_column("company_profiles", "follow_up_note")
    op.drop_column("company_profiles", "last_contacted_at")
    op.drop_constraint("level_known", "opportunities", type_="check")
    op.drop_column("opportunities", "level")
    op.drop_constraint("looking_for_valid", "profiles", type_="check")
    op.execute("UPDATE profiles SET looking_for = ARRAY['hiring'] WHERE cardinality(looking_for) = 0")
    op.execute("UPDATE profiles SET level = 'beginner' WHERE level IS NULL")
    op.create_check_constraint(
        "looking_for_valid",
        "profiles",
        "cardinality(looking_for) >= 1 AND looking_for <@ "
        "ARRAY['job','internship','learning','collaboration','clients','mentoring','hiring']::text[]",
    )
    op.alter_column("profiles", "level", nullable=False)
    op.drop_index("ix_announcements_active", table_name="announcements")
    op.execute(
        "UPDATE announcements SET is_active = false WHERE is_active AND id <> "
        "(SELECT id FROM announcements WHERE is_active ORDER BY created_at DESC LIMIT 1)"
    )
    op.create_index(
        "uq_announcements_one_active", "announcements", ["is_active"], unique=True, postgresql_where=sa.text("is_active")
    )
    op.drop_constraint(op.f("fk_users_staff_role_id_staff_roles"), "users", type_="foreignkey")
    # Back to area tick boxes: any permission in an area gives the whole area.
    op.execute(
        "UPDATE users SET admin_permissions = ARRAY(SELECT DISTINCT CASE WHEN split_part(p, '.', 1) = 'events' "
        "THEN 'content' WHEN p IN ('members.export','opportunities.export') THEN 'export' ELSE split_part(p, '.', 1) END "
        "FROM unnest(admin_permissions) p) WHERE role = 'admin'"
    )
    op.execute("UPDATE users SET admin_permissions = '{}' WHERE role <> 'admin'")
    op.drop_column("users", "extra_permissions")
    op.drop_column("users", "role_title")
    op.drop_column("users", "staff_role_id")
    op.create_check_constraint(
        "admin_permissions_known",
        "users",
        "admin_permissions <@ ARRAY['opportunities','companies','members','export','reports','messages',"
        "'announcements','community','content']::text[]",
    )
    op.drop_index("uq_staff_roles_team_name", table_name="staff_roles")
    op.drop_table("staff_roles")
