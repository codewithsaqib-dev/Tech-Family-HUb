import uuid

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import today_local
from app.core.errors import BadRequest, Conflict, Forbidden, NotFound
from app.core.pagination import clamp_limit, encode_cursor
from app.core.scam import scam_flag
from app.models import Opportunity, OpportunityReport, User
from app.models.enums import (
    AccountStatus,
    FieldKey,
    OpportunityStatus,
    OpportunityType,
    ReportStatus,
)
from app.repositories.activity_repo import ActivityRepository
from app.repositories.opportunity_repo import OpportunityRepository
from app.repositories.report_repo import ReportRepository
from app.schemas.common import Page
from app.schemas.opportunity import (
    CityCount,
    OpportunityCreate,
    OpportunityOut,
    OpportunityUpdate,
    OwnedOpportunityOut,
    ReportIn,
    ReportOut,
    SitemapItemOut,
)

# Open reports from different members that hide a live job until an admin checks it (#19).
AUTO_HIDE_REPORTS = 3
HIDDEN_BY_REPORTS = "Hidden automatically after {n} reports. Check the Reports page before approving again."


class OpportunityService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = OpportunityRepository(session)
        self.activity = ActivityRepository(session)
        self.reports = ReportRepository(session)

    async def list_public(
        self,
        viewer: User | None,
        *,
        q: str | None,
        type_: OpportunityType | None,
        field: FieldKey | None,
        remote: bool | None,
        cursor: str | None,
        limit: int | None,
        work_mode: str | None = None,
        abroad: bool | None = None,
        city: str | None = None,
        company_id: uuid.UUID | None = None,
    ) -> Page[OpportunityOut]:
        n = clamp_limit(limit)
        rows, has_more = await self.repo.list_live(
            today=today_local(),
            q=(q or "").strip()[:100] or None,
            type_=type_,
            field=field,
            remote=remote,
            cursor=cursor,
            limit=n,
            work_mode=work_mode,
            abroad=abroad,
            city=city,
            company_id=company_id,
        )
        items = await self.decorate(list(rows), viewer)
        next_cursor = (
            encode_cursor(rows[-1].created_at, rows[-1].id)
            if has_more and rows
            else None
        )
        return Page[OpportunityOut](items=items, next_cursor=next_cursor)

    async def get_public(
        self, opportunity_id: uuid.UUID, viewer: User | None
    ) -> OpportunityOut:
        o = await self.repo.get_live(opportunity_id, today_local())
        if o is None:
            raise NotFound("Opportunity not found.")
        return (await self.decorate([o], viewer))[0]

    async def decorate(self, rows: list[Opportunity], viewer: User | None) -> list[OpportunityOut]:
        """Adds saved / applied flags for the viewer and the company's page link and logo."""
        from sqlalchemy import select

        from app.models import Application
        from app.services.company_service import CompanyService

        ids = [o.id for o in rows]
        saved = await self.activity.saved_ids(viewer.id, ids) if viewer else set()
        applied: set[uuid.UUID] = set()
        if viewer and ids:
            applied = set((await self.session.execute(
                select(Application.opportunity_id).where(Application.user_id == viewer.id, Application.opportunity_id.in_(ids))
            )).scalars().all())
        brands = await CompanyService(self.session).brand_for({o.company_id for o in rows if o.company_id})
        out = []
        for o in rows:
            slug, logo = brands.get(o.company_id, (None, None)) if o.company_id else (None, None)
            out.append(OpportunityOut.model_validate(o).model_copy(update={
                "is_saved": o.id in saved, "has_applied": o.id in applied, "company_slug": slug, "company_logo_id": logo,
            }))
        return out

    async def featured(self, viewer: User | None) -> list[OpportunityOut]:
        return await self.decorate(list(await self.repo.featured(today_local())), viewer)

    async def similar(self, opportunity_id: uuid.UUID, viewer: User | None) -> list[OpportunityOut]:
        o = await self.repo.get_live(opportunity_id, today_local())
        if o is None:
            raise NotFound("Opportunity not found.")
        return await self.decorate(list(await self.repo.similar(o, today_local())), viewer)

    async def for_me(self, viewer: User) -> list[OpportunityOut]:
        fields = list(viewer.profile.fields) if viewer.profile else []
        return await self.decorate(list(await self.repo.for_fields(fields, today_local())), viewer)

    async def cities(self) -> list[CityCount]:
        return [CityCount(city=c, jobs=n) for c, n in await self.repo.city_counts(today_local())]

    async def create(
        self, poster: User, data: OpportunityCreate
    ) -> OwnedOpportunityOut:
        if poster.status != AccountStatus.ACTIVE:
            raise Forbidden("Your company account is awaiting admin approval.")
        await self._check_extras(poster, data, None)
        o = Opportunity(
            **data.model_dump(exclude={"website", "confirm_duplicate"}),
            status=OpportunityStatus.PENDING,
            posted_by=poster.id,
            company_id=poster.company_id,
            flag_reason=scam_flag(
                data.title, data.company_name, data.description, data.apply_link
            ),
        )
        self.repo.add(o)
        await self.session.commit()
        return OwnedOpportunityOut.model_validate(o)

    async def list_mine(
        self, poster: User, cursor: str | None, limit: int | None
    ) -> Page[OwnedOpportunityOut]:
        n = clamp_limit(limit)
        rows, has_more = await self.repo.list_by_poster(
            poster.company_id, cursor=cursor, limit=n
        )
        counts = await self.activity.counts_for(o.id for o in rows)
        items = []
        for o in rows:
            out = OwnedOpportunityOut.model_validate(o)
            # Fix List 2 #17: views, clicks and saves only for those allowed to see the analytics.
            if poster.company_can("analytics.view"):
                out.apply_clicks, out.saves = counts.get(o.id, (0, 0))
            items.append(out)
        next_cursor = (
            encode_cursor(rows[-1].created_at, rows[-1].id)
            if has_more and rows
            else None
        )
        return Page[OwnedOpportunityOut](items=items, next_cursor=next_cursor)

    async def save(self, user: User, opportunity_id: uuid.UUID) -> None:
        if await self.repo.get_live(opportunity_id, today_local()) is None:
            raise NotFound("Opportunity not found.")
        if await self.activity.get_saved(user.id, opportunity_id) is None:
            self.activity.add_saved(user.id, opportunity_id)
            try:
                await self.session.commit()
            except IntegrityError:  # saved twice at the same moment: already saved
                await self.session.rollback()

    async def unsave(self, user: User, opportunity_id: uuid.UUID) -> None:
        await self.activity.remove_saved(user.id, opportunity_id)
        await self.session.commit()

    async def record_apply(self, user: User, opportunity_id: uuid.UUID) -> None:
        if await self.repo.get_live(opportunity_id, today_local()) is None:
            raise NotFound("Opportunity not found.")
        await self.activity.record_click(user.id, opportunity_id)
        try:
            await self.session.commit()
        except IntegrityError:  # two clicks at the same moment: one row is enough
            await self.session.rollback()

    async def get_mine(
        self, poster: User, opportunity_id: uuid.UUID
    ) -> OwnedOpportunityOut:
        o = await self.repo.get_owned(opportunity_id, poster.company_id)
        if o is None:
            raise NotFound("Opportunity not found.")
        return OwnedOpportunityOut.model_validate(o)

    async def update_mine(
        self, poster: User, opportunity_id: uuid.UUID, data: OpportunityUpdate
    ) -> OwnedOpportunityOut:
        """#22: any edit sends the post back to the admin queue, so nothing changes publicly unreviewed."""
        if poster.status != AccountStatus.ACTIVE:
            raise Forbidden("Your company account is awaiting admin approval.")
        o = await self.repo.get_owned(opportunity_id, poster.company_id)
        if o is None:
            raise NotFound("Opportunity not found.")
        await self._check_extras(poster, data, o.id)
        for key, value in data.model_dump(exclude={"website", "confirm_duplicate"}).items():
            setattr(o, key, value)
        self._back_to_review(o)
        await self.session.commit()
        await self.session.refresh(o)
        return OwnedOpportunityOut.model_validate(o)

    async def close_mine(
        self, poster: User, opportunity_id: uuid.UUID
    ) -> OwnedOpportunityOut:
        o = await self.repo.get_owned(opportunity_id, poster.company_id)
        if o is None:
            raise NotFound("Opportunity not found.")
        if o.status == OpportunityStatus.CLOSED:
            return OwnedOpportunityOut.model_validate(o)
        o.status = OpportunityStatus.CLOSED
        await self.session.commit()
        await self.session.refresh(o)
        return OwnedOpportunityOut.model_validate(o)

    async def repost_mine(
        self, poster: User, opportunity_id: uuid.UUID
    ) -> OwnedOpportunityOut:
        """Re-open a closed or expired post. It goes back for review; a past deadline must be changed first."""
        if poster.status != AccountStatus.ACTIVE:
            raise Forbidden("Your company account is awaiting admin approval.")
        o = await self.repo.get_owned(opportunity_id, poster.company_id)
        if o is None:
            raise NotFound("Opportunity not found.")
        if o.status not in (OpportunityStatus.CLOSED, OpportunityStatus.EXPIRED):
            raise BadRequest("Only closed or expired posts can be re-posted.")
        if o.deadline is not None and o.deadline < today_local():
            raise BadRequest(
                "The deadline has passed. Edit the post and set a new deadline instead."
            )
        self._back_to_review(o)
        await self.session.commit()
        await self.session.refresh(o)
        return OwnedOpportunityOut.model_validate(o)

    async def _check_extras(self, poster: User, data: OpportunityCreate, exclude: uuid.UUID | None) -> None:
        from datetime import timedelta

        if not data.confirm_duplicate:
            dup = await self.repo.recent_same_title(poster.company_id, data.title, today_local() - timedelta(days=30), exclude)
            if dup is not None:
                raise Conflict(
                    "You posted an opportunity with the same title in the last 30 days. "
                    "If this is a different opening, tick 'Post anyway'."
                )
        if data.test_id is not None:
            from app.services.access import test_usable_by

            if not await test_usable_by(self.session, data.test_id, poster):
                raise BadRequest("Choose an approved test (yours or one of the website's tests).")

    def _back_to_review(self, o: Opportunity) -> None:
        o.status = OpportunityStatus.PENDING
        o.reject_reason = None
        o.approved_by = None
        o.reviewed_at = None
        o.flag_reason = scam_flag(o.title, o.company_name, o.description, o.apply_link)

    async def report(
        self, user: User, opportunity_id: uuid.UUID, data: ReportIn
    ) -> ReportOut:
        o = await self.repo.get_live(opportunity_id, today_local())
        if o is None:
            raise NotFound("Opportunity not found.")
        if o.posted_by == user.id or o.company_id == user.company_id:
            raise BadRequest("You cannot report your own post.")
        if await self.reports.get_for(o.id, user.id) is not None:
            raise Conflict(
                "You have already reported this opportunity. Our team will review it."
            )
        report = OpportunityReport(
            opportunity_id=o.id,
            reporter_id=user.id,
            reason=data.reason,
            details=data.details or None,
            status=ReportStatus.OPEN,
        )
        self.reports.add(report)
        try:
            await self.session.flush()
        except (
            IntegrityError
        ) as exc:  # two reports from the same member at the same moment
            await self.session.rollback()
            raise Conflict(
                "You have already reported this opportunity. Our team will review it."
            ) from exc
        open_count = await self.reports.count_open_for(o.id)
        if open_count >= AUTO_HIDE_REPORTS:
            # Hide it: back to the admin queue with a clear note.
            o.status = OpportunityStatus.PENDING
            o.flag_reason = HIDDEN_BY_REPORTS.format(n=open_count)
        await self.session.commit()
        return ReportOut.model_validate(report)

    async def sitemap(self) -> list[SitemapItemOut]:
        rows = await self.repo.list_for_sitemap(today_local())
        return [
            SitemapItemOut(id=row_id, updated_at=updated) for row_id, updated in rows
        ]  # type: ignore[arg-type]
