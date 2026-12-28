"""Create (or update) the first admin from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME in .env.

    alembic upgrade head                    # schema first
    python -m scripts.seed_admin            # admin only
    python -m scripts.seed_admin --demo     # + sample company, sample student and 6 sample opportunities

Samples are clearly marked: titles start with "[Sample]", accounts use @example.com.
Remove them before launch:  DELETE FROM users WHERE email LIKE '%@example.com';  (posts cascade)
Safe to run again: existing rows are updated, not duplicated. Runs as the app role (DATABASE_URL).
"""

import argparse
import asyncio
import sys
from datetime import timedelta

from sqlalchemy import select, text
from sqlalchemy.exc import ProgrammingError

from app.core.clock import today_local, utcnow
from app.core.config import settings
from app.core.database import SessionLocal, engine
from app.core.security import hash_password
from app.models import Opportunity, Profile, User
from app.models.enums import (
    AccountStatus,
    ExperienceLevel,
    FieldKey,
    LookingFor,
    OpportunityStatus,
    OpportunityType,
    Role,
)

SAMPLE_COMPANY_NAME = "Sample Software House"
DEMO_COMPANY = ("company@example.com", "Company123", SAMPLE_COMPANY_NAME)
DEMO_STUDENT = ("student@example.com", "Student123", "Sample Student")

DEMO_OPPORTUNITIES = [
    ("Junior React Developer", OpportunityType.JOB, FieldKey.WEB_MOBILE, "Remote", True),
    ("AI / ML Intern", OpportunityType.INTERNSHIP, FieldKey.AI, "Islamabad", False),
    ("UI/UX Designer", OpportunityType.JOB, FieldKey.UIUX_DESIGN, "Lahore", False),
    ("Python Backend Developer", OpportunityType.JOB, FieldKey.SOFTWARE_ENGINEERING, "Remote", True),
    ("Network Support Intern", OpportunityType.INTERNSHIP, FieldKey.NETWORKING, "Peshawar", False),
    ("WordPress Website Project", OpportunityType.FREELANCE, FieldKey.WEB_MOBILE, "Remote", True),
]


async def upsert_user(session, email: str, password: str, name: str, role: Role, profile: dict | None) -> User:  # type: ignore[no-untyped-def,type-arg]
    user = (await session.execute(select(User).where(User.email == email.lower()))).scalar_one_or_none()
    if user is None:
        user = User(email=email.lower(), password_hash=hash_password(password), full_name=name, role=role,
                    status=AccountStatus.ACTIVE, is_super_admin=role == Role.ADMIN)
        session.add(user)
        await session.flush()
        if profile:
            session.add(Profile(user_id=user.id, **profile))
        print(f"created {role.value}: {email}")
    else:
        user.password_hash = hash_password(password)
        user.full_name = name
        user.role = role
        user.status = AccountStatus.ACTIVE
        # The .env admin is the founder account: always the Super Admin (#9).
        user.is_super_admin = role == Role.ADMIN
        print(f"updated {role.value}: {email}")
    return user


async def main(demo: bool) -> int:
    if not settings.ADMIN_EMAIL or not settings.ADMIN_PASSWORD:
        print("Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env first.", file=sys.stderr)
        return 1
    if len(settings.ADMIN_PASSWORD) < 10:
        print("ADMIN_PASSWORD must be at least 10 characters.", file=sys.stderr)
        return 1

    async with SessionLocal() as session:
        try:
            await session.execute(text("SELECT 1 FROM users LIMIT 1"))
        except ProgrammingError:
            print("Tables not found. Run `alembic upgrade head` first.", file=sys.stderr)
            return 1
        await upsert_user(session, settings.ADMIN_EMAIL, settings.ADMIN_PASSWORD, settings.ADMIN_NAME, Role.ADMIN, None)

        if demo:
            company = await upsert_user(
                session, *DEMO_COMPANY, Role.COMPANY,
                {"city": "Peshawar", "institution": SAMPLE_COMPANY_NAME, "fields": [FieldKey.WEB_MOBILE.value],
                 "level": ExperienceLevel.EXPERT, "portfolio_url": "https://example.com",
                 "looking_for": [LookingFor.HIRING.value]},
            )
            await upsert_user(
                session, *DEMO_STUDENT, Role.STUDENT,
                {"city": "Mingora", "institution": "University of Swat",
                 "fields": [FieldKey.SOFTWARE_ENGINEERING.value, FieldKey.WEB_MOBILE.value],
                 "level": ExperienceLevel.BEGINNER, "github_url": "https://github.com/demo",
                 "looking_for": [LookingFor.INTERNSHIP.value, LookingFor.LEARNING.value]},
            )
            admin = (await session.execute(select(User).where(User.email == settings.ADMIN_EMAIL.lower()))).scalar_one()
            for i, (base_title, type_, field, location, remote) in enumerate(DEMO_OPPORTUNITIES):
                title = f"[Sample] {base_title}"
                exists = await session.execute(
                    select(Opportunity.id).where(Opportunity.title == title, Opportunity.posted_by == company.id)
                )
                if exists.first():
                    continue
                session.add(Opportunity(
                    title=title, company_name=SAMPLE_COMPANY_NAME, type=type_, field=field, location=location,
                    is_remote=remote, apply_link="https://example.com/apply",
                    deadline=today_local() + timedelta(days=14 + i * 3),
                    description=(
                        f"SAMPLE POST, not a real opportunity. {base_title}: responsibilities, skills and "
                        "stipend would be listed here."
                    ),
                    contact_person="HR Team", contact_email="hr@example.com",
                    status=OpportunityStatus.APPROVED, posted_by=company.id, approved_by=admin.id,
                    reviewed_at=utcnow(), created_at=utcnow() - timedelta(hours=i),
                ))
            print(f"sample opportunities ready ({len(DEMO_OPPORTUNITIES)}, titles start with [Sample])")

        await session.commit()
    await engine.dispose()
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--demo", action="store_true", help="also create sample accounts and opportunities")
    sys.exit(asyncio.run(main(parser.parse_args().demo)))
