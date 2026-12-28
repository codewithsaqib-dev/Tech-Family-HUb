import uuid
from collections.abc import Sequence

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Announcement


class AnnouncementRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    def add(self, announcement: Announcement) -> None:
        self.session.add(announcement)

    async def get(self, announcement_id: uuid.UUID) -> Announcement | None:
        return await self.session.get(Announcement, announcement_id)

    async def active(self) -> Announcement | None:
        """The newest active announcement."""
        rows = await self.all_active()
        return rows[0] if rows else None

    async def all_active(self) -> Sequence[Announcement]:
        stmt = select(Announcement).where(Announcement.is_active.is_(True)).order_by(Announcement.created_at.desc())
        return (await self.session.execute(stmt)).scalars().all()

    async def count_active(self, except_id: uuid.UUID | None = None) -> int:
        stmt = select(func.count()).select_from(Announcement).where(Announcement.is_active.is_(True))
        if except_id is not None:
            stmt = stmt.where(Announcement.id != except_id)
        return int((await self.session.execute(stmt)).scalar_one())

    async def deactivate_all(self, except_id: uuid.UUID | None = None) -> None:
        stmt = (
            update(Announcement)
            .where(Announcement.is_active.is_(True))
            .values(is_active=False)
        )
        if except_id is not None:
            stmt = stmt.where(Announcement.id != except_id)
        await self.session.execute(stmt)

    async def recent(self, limit: int = 20) -> Sequence[Announcement]:
        stmt = (
            select(Announcement).order_by(Announcement.created_at.desc()).limit(limit)
        )
        return (await self.session.execute(stmt)).scalars().all()

    async def delete(self, announcement: Announcement) -> None:
        await self.session.delete(announcement)
