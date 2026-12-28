"""Saved opportunities and apply clicks (per member)."""

import uuid
from collections.abc import Iterable, Sequence
from datetime import datetime

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import utcnow
from app.core.pagination import keyset_before, split_page
from app.models import ApplicationClick, Opportunity, SavedOpportunity


class ActivityRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # ---------- saved ----------

    async def get_saved(
        self, user_id: uuid.UUID, opportunity_id: uuid.UUID
    ) -> SavedOpportunity | None:
        return await self.session.get(SavedOpportunity, (user_id, opportunity_id))

    def add_saved(self, user_id: uuid.UUID, opportunity_id: uuid.UUID) -> None:
        self.session.add(
            SavedOpportunity(user_id=user_id, opportunity_id=opportunity_id)
        )

    async def remove_saved(self, user_id: uuid.UUID, opportunity_id: uuid.UUID) -> None:
        await self.session.execute(
            delete(SavedOpportunity).where(
                SavedOpportunity.user_id == user_id,
                SavedOpportunity.opportunity_id == opportunity_id,
            )
        )

    async def saved_ids(
        self, user_id: uuid.UUID, opportunity_ids: Iterable[uuid.UUID]
    ) -> set[uuid.UUID]:
        """Which of these opportunities the user saved (one query per page, not per card)."""
        ids = list(opportunity_ids)
        if not ids:
            return set()
        stmt = select(SavedOpportunity.opportunity_id).where(
            SavedOpportunity.user_id == user_id,
            SavedOpportunity.opportunity_id.in_(ids),
        )
        return set((await self.session.execute(stmt)).scalars().all())

    async def list_saved(
        self, user_id: uuid.UUID, *, cursor: str | None, limit: int
    ) -> tuple[Sequence[tuple[Opportunity, datetime]], bool]:
        stmt = (
            select(Opportunity, SavedOpportunity.created_at)
            .join(SavedOpportunity, SavedOpportunity.opportunity_id == Opportunity.id)
            .where(SavedOpportunity.user_id == user_id)
        )
        if cursor:
            stmt = stmt.where(
                keyset_before(
                    SavedOpportunity.created_at, SavedOpportunity.opportunity_id, cursor
                )
            )
        stmt = stmt.order_by(
            SavedOpportunity.created_at.desc(), SavedOpportunity.opportunity_id.desc()
        ).limit(limit + 1)
        rows = [(o, at) for o, at in (await self.session.execute(stmt)).all()]
        return split_page(rows, limit)

    # ---------- apply clicks ----------

    async def record_click(self, user_id: uuid.UUID, opportunity_id: uuid.UUID) -> None:
        existing = await self.session.get(ApplicationClick, (user_id, opportunity_id))
        if existing:
            existing.clicked_at = utcnow()
        else:
            self.session.add(
                ApplicationClick(user_id=user_id, opportunity_id=opportunity_id)
            )

    async def list_clicks(
        self, user_id: uuid.UUID, *, cursor: str | None, limit: int
    ) -> tuple[Sequence[tuple[Opportunity, datetime]], bool]:
        stmt = (
            select(Opportunity, ApplicationClick.clicked_at)
            .join(ApplicationClick, ApplicationClick.opportunity_id == Opportunity.id)
            .where(ApplicationClick.user_id == user_id)
        )
        if cursor:
            stmt = stmt.where(
                keyset_before(
                    ApplicationClick.clicked_at, ApplicationClick.opportunity_id, cursor
                )
            )
        stmt = stmt.order_by(
            ApplicationClick.clicked_at.desc(), ApplicationClick.opportunity_id.desc()
        ).limit(limit + 1)
        rows = [(o, at) for o, at in (await self.session.execute(stmt)).all()]
        return split_page(rows, limit)

    async def counts_for(
        self, opportunity_ids: Iterable[uuid.UUID]
    ) -> dict[uuid.UUID, tuple[int, int]]:
        """#15: (apply clicks, saves) per opportunity, for the company dashboard."""
        ids = list(opportunity_ids)
        if not ids:
            return {}
        clicks = dict(
            (
                await self.session.execute(
                    select(ApplicationClick.opportunity_id, func.count())
                    .where(ApplicationClick.opportunity_id.in_(ids))
                    .group_by(ApplicationClick.opportunity_id)
                )
            ).all()
        )
        saves = dict(
            (
                await self.session.execute(
                    select(SavedOpportunity.opportunity_id, func.count())
                    .where(SavedOpportunity.opportunity_id.in_(ids))
                    .group_by(SavedOpportunity.opportunity_id)
                )
            ).all()
        )
        return {i: (int(clicks.get(i, 0)), int(saves.get(i, 0))) for i in ids}
