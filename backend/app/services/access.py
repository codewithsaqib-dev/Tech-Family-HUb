"""Cross-module access rules (who may open a private file, who may start a conversation, job tests)."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Upload, User
from app.models.enums import Role

# Roles that may send the first message (#42): companies, clients and admins. Members can reply.
STARTER_ROLES = frozenset({Role.COMPANY, Role.CLIENT, Role.ADMIN})


async def company_may_open_file(session: AsyncSession, viewer: User, upload: Upload) -> bool:
    """A company (or its recruiter) may open the CV / profile documents of someone who applied to one of its jobs."""
    if viewer.role != Role.COMPANY or upload.kind not in ("cv", "certificate", "education_doc"):
        return False
    from app.models import Application, Opportunity

    stmt = (
        select(Application.id)
        .join(Opportunity, Opportunity.id == Application.opportunity_id)
        .where(Application.user_id == upload.owner_id, Opportunity.company_id == viewer.company_id)
        .limit(1)
    )
    return (await session.execute(stmt)).first() is not None


async def may_start_conversation(session: AsyncSession, starter: User, target: User) -> bool:
    if starter.role in STARTER_ROLES:
        return True
    # Members may message each other after a connection on the site (team-up, mentorship, projects).
    try:
        from app.services.community_service import members_connected
    except ImportError:
        return False
    return await members_connected(session, starter.id, target.id)


async def test_usable_by(session: AsyncSession, test_id: object, poster: User) -> bool:
    """A job can require an approved skill test made by the website or by this company (#43)."""
    try:
        from app.services.test_service import test_usable_for_job
    except ImportError:
        return False
    return await test_usable_for_job(session, test_id, poster)


async def passed_test_score(session: AsyncSession, user_id: object, test_id: object) -> int | None:
    """Best passing score of this member on this test, or None (#43)."""
    try:
        from app.services.test_service import best_passed_score
    except ImportError:
        return None
    return await best_passed_score(session, user_id, test_id)
