import uuid
from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import apply_keyset, split_page
from app.models import AdminAction


class AdminActionRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    def add(self, action: AdminAction) -> None:
        self.session.add(action)

    async def list_page(
        self, *, admin_id: uuid.UUID | None, cursor: str | None, limit: int
    ) -> tuple[Sequence[AdminAction], bool]:
        stmt = select(AdminAction)
        if admin_id is not None:
            stmt = stmt.where(AdminAction.admin_id == admin_id)
        stmt = apply_keyset(stmt, AdminAction.created_at, AdminAction.id, cursor, limit)
        rows = list((await self.session.execute(stmt)).scalars().all())
        return split_page(rows, limit)
