import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status

from app.core.deps import DB, CompanyPerm, CurrentUser, OptionalUser, PosterUser
from app.core.errors import Forbidden

# Fix List 2 #17: what a company team member may do with the company's jobs.
JobsPost = CompanyPerm("jobs.post")
JobsEdit = CompanyPerm("jobs.edit")
JobsDelete = CompanyPerm("jobs.delete")


def _may_see_jobs(user: PosterUser) -> None:
    if not any(user.company_can(p) for p in ("jobs", "applicants", "analytics")):
        raise Forbidden("Your company role does not allow this. Ask the company owner.")
from app.core.rate_limit import rate_limit
from app.models.enums import FieldKey, OpportunityType
from app.schemas.common import Page
from app.schemas.opportunity import (
    OpportunityCreate,
    OpportunityOut,
    OpportunityUpdate,
    OwnedOpportunityOut,
    ReportIn,
    ReportOut,
    SitemapItemOut,
)
from app.services.opportunity_service import OpportunityService

router = APIRouter(prefix="/opportunities", tags=["opportunities"])


@router.get("", response_model=Page[OpportunityOut])
async def list_opportunities(
    db: DB,
    viewer: OptionalUser,
    q: str | None = Query(default=None, max_length=100),
    type: OpportunityType | None = Query(default=None),
    field: FieldKey | None = Query(default=None),
    remote: bool | None = Query(default=None),
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
    work_mode: Literal["onsite", "remote", "hybrid"] | None = None,
    abroad: bool | None = None,
    city: str | None = Query(default=None, max_length=80),
    company: uuid.UUID | None = None,
) -> Page[OpportunityOut]:
    """Approved opportunities that are not past their deadline, newest first."""
    return await OpportunityService(db).list_public(
        viewer, q=q, type_=type, field=field, remote=remote, cursor=cursor, limit=limit,
        work_mode=work_mode, abroad=abroad, city=city, company_id=company,
    )


@router.get("/mine", response_model=Page[OwnedOpportunityOut])
async def my_opportunities(
    user: PosterUser,
    db: DB,
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
) -> Page[OwnedOpportunityOut]:
    _may_see_jobs(user)
    return await OpportunityService(db).list_mine(user, cursor, limit)


@router.get("/sitemap", response_model=list[SitemapItemOut])
async def sitemap(db: DB) -> list[SitemapItemOut]:
    """Ids of live posts for the website's sitemap.xml (#113). No personal data."""
    return await OpportunityService(db).sitemap()


@router.get("/mine/{opportunity_id}", response_model=OwnedOpportunityOut)
async def my_opportunity(
    opportunity_id: uuid.UUID, user: PosterUser, db: DB
) -> OwnedOpportunityOut:
    _may_see_jobs(user)
    return await OpportunityService(db).get_mine(user, opportunity_id)


@router.patch(
    "/mine/{opportunity_id}",
    response_model=OwnedOpportunityOut,
    dependencies=[Depends(rate_limit("opportunity_submit", 10, 3600))],
)
async def update_my_opportunity(
    opportunity_id: uuid.UUID, data: OpportunityUpdate, user: JobsEdit, db: DB
) -> OwnedOpportunityOut:
    """#22: edit your own post. It goes back to Pending until an admin approves it again."""
    return await OpportunityService(db).update_mine(user, opportunity_id, data)


@router.post("/mine/{opportunity_id}/close", response_model=OwnedOpportunityOut)
async def close_my_opportunity(
    opportunity_id: uuid.UUID, user: JobsDelete, db: DB
) -> OwnedOpportunityOut:
    return await OpportunityService(db).close_mine(user, opportunity_id)


@router.post(
    "/mine/{opportunity_id}/repost",
    response_model=OwnedOpportunityOut,
    dependencies=[Depends(rate_limit("opportunity_submit", 10, 3600))],
)
async def repost_my_opportunity(
    opportunity_id: uuid.UUID, user: JobsEdit, db: DB
) -> OwnedOpportunityOut:
    return await OpportunityService(db).repost_mine(user, opportunity_id)


@router.get("/{opportunity_id}", response_model=OpportunityOut)
async def get_opportunity(
    opportunity_id: uuid.UUID, db: DB, viewer: OptionalUser
) -> OpportunityOut:
    return await OpportunityService(db).get_public(opportunity_id, viewer)


@router.post(
    "",
    response_model=OwnedOpportunityOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("opportunity_submit", 10, 3600))],
)
async def create_opportunity(
    data: OpportunityCreate, user: JobsPost, db: DB
) -> OwnedOpportunityOut:
    """Company and client accounts only. Always starts as pending until an admin approves it."""
    return await OpportunityService(db).create(user, data)


@router.post("/{opportunity_id}/save", status_code=status.HTTP_204_NO_CONTENT)
async def save_opportunity(
    opportunity_id: uuid.UUID, user: CurrentUser, db: DB
) -> Response:
    await OpportunityService(db).save(user, opportunity_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{opportunity_id}/save", status_code=status.HTTP_204_NO_CONTENT)
async def unsave_opportunity(
    opportunity_id: uuid.UUID, user: CurrentUser, db: DB
) -> Response:
    await OpportunityService(db).unsave(user, opportunity_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{opportunity_id}/apply-click", status_code=status.HTTP_204_NO_CONTENT)
async def record_apply_click(
    opportunity_id: uuid.UUID, user: CurrentUser, db: DB
) -> Response:
    await OpportunityService(db).record_apply(user, opportunity_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{opportunity_id}/report",
    response_model=ReportOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("report", 10, 3600))],
)
async def report_opportunity(
    opportunity_id: uuid.UUID, data: ReportIn, user: CurrentUser, db: DB
) -> ReportOut:
    """#19: logged-in members report fake, scam or wrong posts. One report per member per post."""
    return await OpportunityService(db).report(user, opportunity_id, data)
