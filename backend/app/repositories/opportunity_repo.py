import re
import uuid
from collections.abc import Sequence
from datetime import date

from sqlalchemy import Select, func, literal, or_, select, update
from sqlalchemy.dialects.postgresql import REGCONFIG
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.pagination import apply_keyset, split_page
from app.models import Opportunity
from app.models.enums import FieldKey, OpportunityStatus, OpportunityType

_WORD_RE = re.compile(r"[^\W_]+", re.UNICODE)


def prefix_tsquery(q: str) -> str | None:
    """'React dev' -> 'react:* & dev:*'. Only letters/digits survive, so the text can never inject
    tsquery operators; it is still sent as a bound parameter, not pasted into SQL."""
    words = _WORD_RE.findall(q.lower())[:8]
    return " & ".join(f"{w[:40]}:*" for w in words) or None


def live_filter(today: date) -> tuple:  # type: ignore[type-arg]
    """Approved and not past its deadline (a deadline of today is still open)."""
    return (
        Opportunity.status == OpportunityStatus.APPROVED,
        or_(Opportunity.deadline.is_(None), Opportunity.deadline >= today),
    )


class OpportunityRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    def add(self, opportunity: Opportunity) -> None:
        self.session.add(opportunity)

    async def get(
        self, opportunity_id: uuid.UUID, *, with_poster: bool = False
    ) -> Opportunity | None:
        stmt = select(Opportunity).where(Opportunity.id == opportunity_id)
        if with_poster:
            stmt = stmt.options(selectinload(Opportunity.poster))
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_live(
        self, opportunity_id: uuid.UUID, today: date
    ) -> Opportunity | None:
        stmt = select(Opportunity).where(
            Opportunity.id == opportunity_id, *live_filter(today)
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_live(
        self,
        *,
        today: date,
        q: str | None,
        type_: OpportunityType | None,
        field: FieldKey | None,
        remote: bool | None,
        cursor: str | None,
        limit: int,
        work_mode: str | None = None,
        abroad: bool | None = None,
        city: str | None = None,
        company_id: uuid.UUID | None = None,
    ) -> tuple[Sequence[Opportunity], bool]:
        stmt: Select[tuple[Opportunity]] = select(Opportunity).where(
            *live_filter(today)
        )
        if work_mode:
            stmt = stmt.where(Opportunity.work_mode == work_mode)
        if abroad is not None:
            stmt = stmt.where(Opportunity.is_abroad.is_(abroad))
        if city:
            stmt = stmt.where(func.lower(Opportunity.location).contains(city.strip().lower()[:60]))
        if company_id:
            stmt = stmt.where(Opportunity.company_id == company_id)
        if type_:
            stmt = stmt.where(Opportunity.type == type_)
        if field:
            stmt = stmt.where(Opportunity.field == field)
        if remote is not None:
            stmt = stmt.where(Opportunity.is_remote.is_(remote))
        if q:
            tsquery = prefix_tsquery(q)
            if tsquery is None:  # only punctuation: nothing can match
                return [], False
            stmt = stmt.where(
                Opportunity.search_vector.op("@@")(
                    func.to_tsquery(literal("simple", REGCONFIG), tsquery)
                )
            )
        stmt = apply_keyset(stmt, Opportunity.created_at, Opportunity.id, cursor, limit)
        rows = list((await self.session.execute(stmt)).scalars().all())
        return split_page(rows, limit)

    async def list_by_poster(
        self, poster_id: uuid.UUID, *, cursor: str | None, limit: int
    ) -> tuple[Sequence[Opportunity], bool]:
        """poster_id is the company account id (owner): includes posts by its recruiters (#101)."""
        stmt = select(Opportunity).where(
            or_(Opportunity.company_id == poster_id, Opportunity.posted_by == poster_id)
        )
        stmt = apply_keyset(stmt, Opportunity.created_at, Opportunity.id, cursor, limit)
        rows = list((await self.session.execute(stmt)).scalars().all())
        return split_page(rows, limit)

    async def list_by_status(
        self, status: OpportunityStatus, *, cursor: str | None, limit: int
    ) -> tuple[Sequence[Opportunity], bool]:
        stmt = (
            select(Opportunity)
            .options(selectinload(Opportunity.poster))
            .where(Opportunity.status == status)
        )
        stmt = apply_keyset(stmt, Opportunity.created_at, Opportunity.id, cursor, limit)
        rows = list((await self.session.execute(stmt)).scalars().all())
        return split_page(rows, limit)

    async def count_by_status(self, status: OpportunityStatus) -> int:
        stmt = (
            select(func.count())
            .select_from(Opportunity)
            .where(Opportunity.status == status)
        )
        return int((await self.session.execute(stmt)).scalar_one())

    async def get_owned(
        self, opportunity_id: uuid.UUID, poster_id: uuid.UUID
    ) -> Opportunity | None:
        stmt = select(Opportunity).where(
            Opportunity.id == opportunity_id,
            or_(Opportunity.company_id == poster_id, Opportunity.posted_by == poster_id),
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def expire_past_deadline(self, today: date) -> int:
        """#64: approved posts whose last date has passed become 'expired'. Returns how many changed."""
        stmt = (
            update(Opportunity)
            .where(
                Opportunity.status == OpportunityStatus.APPROVED,
                Opportunity.deadline.is_not(None),
                Opportunity.deadline < today,
            )
            .values(status=OpportunityStatus.EXPIRED)
            .execution_options(synchronize_session=False)
        )
        result = await self.session.execute(stmt)
        return int(result.rowcount or 0)  # type: ignore[attr-defined]

    async def list_for_sitemap(
        self, today: date, limit: int = 5000
    ) -> Sequence[tuple[uuid.UUID, object]]:
        stmt = (
            select(Opportunity.id, Opportunity.updated_at)
            .where(*live_filter(today))
            .order_by(Opportunity.created_at.desc())
            .limit(limit)
        )
        return [(row[0], row[1]) for row in (await self.session.execute(stmt)).all()]

    # ---- Phase 3 ----
    async def featured(self, today: date, limit: int = 6) -> Sequence[Opportunity]:
        """#69 pinned by an admin."""
        stmt = (
            select(Opportunity)
            .where(*live_filter(today), Opportunity.pinned_at.is_not(None))
            .order_by(Opportunity.pinned_at.desc())
            .limit(limit)
        )
        return (await self.session.execute(stmt)).scalars().all()

    async def similar(self, o: Opportunity, today: date, limit: int = 4) -> Sequence[Opportunity]:
        """#67 same field first, then same type."""
        stmt = (
            select(Opportunity)
            .where(*live_filter(today), Opportunity.id != o.id, or_(Opportunity.field == o.field, Opportunity.type == o.type))
            .order_by((Opportunity.field == o.field).desc(), Opportunity.created_at.desc())
            .limit(limit)
        )
        return (await self.session.execute(stmt)).scalars().all()

    async def for_fields(self, fields: list[str], today: date, limit: int = 6) -> Sequence[Opportunity]:
        """#23 jobs for you: newest live jobs in the member's fields."""
        if not fields:
            return []
        stmt = (
            select(Opportunity)
            .where(*live_filter(today), Opportunity.field.in_(fields))
            .order_by(Opportunity.created_at.desc())
            .limit(limit)
        )
        return (await self.session.execute(stmt)).scalars().all()

    async def city_counts(self, today: date) -> list[tuple[str, int]]:
        """#70 jobs by city: the first part of the location ("Peshawar, KP" -> peshawar)."""
        city = func.lower(func.trim(func.split_part(Opportunity.location, ",", 1)))
        stmt = (
            select(func.initcap(func.min(city)), func.count())
            .where(*live_filter(today), Opportunity.work_mode != "remote")
            .group_by(city)
            .order_by(func.count().desc())
            .limit(60)
        )
        return [(c, int(n)) for c, n in (await self.session.execute(stmt)).all() if c]

    async def recent_same_title(self, company_id: uuid.UUID, title: str, since: date, exclude: uuid.UUID | None = None) -> Opportunity | None:
        """#73 duplicate warning: the same title from the same company in the last 30 days."""
        stmt = select(Opportunity).where(
            Opportunity.company_id == company_id,
            func.lower(func.trim(Opportunity.title)) == title.strip().lower(),
            Opportunity.status != OpportunityStatus.REJECTED,
            func.date(Opportunity.created_at) >= since,
        )
        if exclude:
            stmt = stmt.where(Opportunity.id != exclude)
        return (await self.session.execute(stmt.limit(1))).scalar_one_or_none()
