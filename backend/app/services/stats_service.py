import time

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.enums import FieldKey
from app.repositories.user_repo import UserRepository
from app.schemas.stats import PublicStatsOut

_TTL_SECONDS = 300
_cache: tuple[float, PublicStatsOut] | None = None


class StatsService:
    """Public home-page numbers. Cached per process for 5 minutes (Redis later)."""

    def __init__(self, session: AsyncSession) -> None:
        self.users = UserRepository(session)

    async def public(self) -> PublicStatsOut:
        global _cache
        now = time.monotonic()
        if _cache and now - _cache[0] < _TTL_SECONDS:
            return _cache[1]
        stats = PublicStatsOut(
            members=await self.users.count_members(),
            cities=await self.users.count_distinct_cities(),
            fields=len(FieldKey),
        )
        _cache = (now, stats)
        return stats


def clear_stats_cache() -> None:
    global _cache
    _cache = None
