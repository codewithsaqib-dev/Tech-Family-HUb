import uuid
from collections.abc import Iterable, Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.pagination import apply_keyset, split_page
from app.models import Opportunity, OpportunityReport
from app.models.enums import ReportStatus


class ReportRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    def add(self, report: OpportunityReport) -> None:
        self.session.add(report)

    async def get(self, report_id: uuid.UUID) -> OpportunityReport | None:
        stmt = (
            select(OpportunityReport)
            .options(
                selectinload(OpportunityReport.opportunity).selectinload(
                    Opportunity.poster
                ),
                selectinload(OpportunityReport.reporter),
            )
            .where(OpportunityReport.id == report_id)
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_for(
        self, opportunity_id: uuid.UUID, reporter_id: uuid.UUID
    ) -> OpportunityReport | None:
        stmt = select(OpportunityReport).where(
            OpportunityReport.opportunity_id == opportunity_id,
            OpportunityReport.reporter_id == reporter_id,
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def count_open_for(self, opportunity_id: uuid.UUID) -> int:
        stmt = (
            select(func.count())
            .select_from(OpportunityReport)
            .where(
                OpportunityReport.opportunity_id == opportunity_id,
                OpportunityReport.status == ReportStatus.OPEN,
            )
        )
        return int((await self.session.execute(stmt)).scalar_one())

    async def open_counts(
        self, opportunity_ids: Iterable[uuid.UUID]
    ) -> dict[uuid.UUID, int]:
        ids = list(opportunity_ids)
        if not ids:
            return {}
        stmt = (
            select(OpportunityReport.opportunity_id, func.count())
            .where(
                OpportunityReport.opportunity_id.in_(ids),
                OpportunityReport.status == ReportStatus.OPEN,
            )
            .group_by(OpportunityReport.opportunity_id)
        )
        return {row[0]: int(row[1]) for row in (await self.session.execute(stmt)).all()}

    async def count_open(self) -> int:
        stmt = (
            select(func.count())
            .select_from(OpportunityReport)
            .where(OpportunityReport.status == ReportStatus.OPEN)
        )
        return int((await self.session.execute(stmt)).scalar_one())

    async def list_page(
        self, status: ReportStatus, *, cursor: str | None, limit: int
    ) -> tuple[Sequence[OpportunityReport], bool]:
        stmt = (
            select(OpportunityReport)
            .options(
                selectinload(OpportunityReport.opportunity).selectinload(
                    Opportunity.poster
                ),
                selectinload(OpportunityReport.reporter),
            )
            .where(OpportunityReport.status == status)
        )
        stmt = apply_keyset(
            stmt, OpportunityReport.created_at, OpportunityReport.id, cursor, limit
        )
        rows = list((await self.session.execute(stmt)).scalars().all())
        return split_page(rows, limit)

    async def open_for_opportunity(
        self, opportunity_id: uuid.UUID
    ) -> Sequence[OpportunityReport]:
        stmt = select(OpportunityReport).where(
            OpportunityReport.opportunity_id == opportunity_id,
            OpportunityReport.status == ReportStatus.OPEN,
        )
        return (await self.session.execute(stmt)).scalars().all()
