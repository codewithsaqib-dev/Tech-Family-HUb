import uuid
from collections.abc import Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import apply_keyset, split_page
from app.models import ContactMessage


class ContactRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    def add(self, message: ContactMessage) -> None:
        self.session.add(message)

    async def list_page(
        self, *, cursor: str | None, limit: int
    ) -> tuple[Sequence[ContactMessage], bool]:
        stmt = apply_keyset(
            select(ContactMessage),
            ContactMessage.created_at,
            ContactMessage.id,
            cursor,
            limit,
        )
        rows = list((await self.session.execute(stmt)).scalars().all())
        return split_page(rows, limit)

    async def count(self) -> int:
        return int(
            (
                await self.session.execute(
                    select(func.count()).select_from(ContactMessage)
                )
            ).scalar_one()
        )

    async def get(self, message_id: uuid.UUID) -> ContactMessage | None:
        return await self.session.get(ContactMessage, message_id)

    async def count_unhandled(self) -> int:
        stmt = (
            select(func.count())
            .select_from(ContactMessage)
            .where(ContactMessage.handled.is_(False))
        )
        return int((await self.session.execute(stmt)).scalar_one())
