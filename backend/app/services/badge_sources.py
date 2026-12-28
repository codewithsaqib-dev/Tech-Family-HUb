"""Collects badges from the modules that award them. Each source is optional so modules stay independent."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession


async def collect_badges(session: AsyncSession, user_id: uuid.UUID) -> list[str]:
    badges: list[str] = []
    from app.services.test_service import passed_skills

    badges += [f"{skill} Verified" for skill, _ in await passed_skills(session, user_id)]
    try:
        from app.services.community_service import community_badges
    except ImportError:
        return badges
    return badges + await community_badges(session, user_id)
