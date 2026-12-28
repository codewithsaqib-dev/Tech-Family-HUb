"""Badges shown on public profiles: verified skills from skill tests (#43) and community roles."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession


async def badges_for(session: AsyncSession, user_id: uuid.UUID) -> list[str]:
    from app.services.badge_sources import collect_badges

    return await collect_badges(session, user_id)
