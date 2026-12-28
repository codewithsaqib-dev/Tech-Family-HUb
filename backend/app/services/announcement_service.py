from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.announcement_repo import AnnouncementRepository
from app.schemas.admin import PublicAnnouncementOut


class AnnouncementService:
    def __init__(self, session: AsyncSession) -> None:
        self.repo = AnnouncementRepository(session)

    async def active(self) -> PublicAnnouncementOut | None:
        a = await self.repo.active()
        return PublicAnnouncementOut.model_validate(a) if a else None

    async def all_active(self) -> list[PublicAnnouncementOut]:
        """Fix List 2 #9: every active announcement, newest first, for the ticker."""
        return [PublicAnnouncementOut.model_validate(a) for a in await self.repo.all_active()]
