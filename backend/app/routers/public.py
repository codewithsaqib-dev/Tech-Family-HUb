from fastapi import APIRouter

from app.core.deps import DB
from app.schemas.admin import PublicAnnouncementOut
from app.schemas.stats import PublicStatsOut
from app.services.announcement_service import AnnouncementService
from app.services.stats_service import StatsService

router = APIRouter(tags=["public"])


@router.get("/stats", response_model=PublicStatsOut)
async def public_stats(db: DB) -> PublicStatsOut:
    """Member count, distinct cities and number of fields for the home page. No personal data."""
    return await StatsService(db).public()


@router.get("/health", include_in_schema=False)
async def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/announcement", response_model=PublicAnnouncementOut | None)
async def announcement(db: DB) -> PublicAnnouncementOut | None:
    """The newest active site-wide announcement (#21), or null."""
    return await AnnouncementService(db).active()


@router.get("/announcements", response_model=list[PublicAnnouncementOut])
async def announcements(db: DB) -> list[PublicAnnouncementOut]:
    """Fix List 2 #9: all active announcements, for the news-ticker bar."""
    return await AnnouncementService(db).all_active()
