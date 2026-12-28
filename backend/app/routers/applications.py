import uuid

from fastapi import APIRouter, Depends, status
from fastapi.responses import Response

from app.core.deps import DB, CompanyPerm, CurrentUser, OptionalUser, Perm, ensure_company

# Fix List 2 #2 / #17: exact permissions.
Applicants = CompanyPerm("applicants.view")
Talent = CompanyPerm("talent.view")
OppFeature = Perm("opportunities.feature")
OppView = Perm("opportunities.view")
from app.core.errors import NotFound
from app.core.rate_limit import rate_limit
from app.schemas.application import (
    ApplicantOut,
    ApplicantStatusIn,
    ApplicationOut,
    ApplyIn,
    NoteIn,
    NoteOut,
    ShortlistItem,
)
from app.schemas.common import APIModel
from app.schemas.opportunity import CityCount, OpportunityOut, SavedSearchIn, SavedSearchOut
from app.services.application_service import ApplicationService
from app.services.opportunity_service import OpportunityService

router = APIRouter(tags=["applications"])


# ---- job extras (must be registered before /opportunities/{id}) ----
@router.get("/opportunities/featured", response_model=list[OpportunityOut])
async def featured(db: DB, viewer: OptionalUser) -> list[OpportunityOut]:
    """#69 jobs pinned by admins."""
    return await OpportunityService(db).featured(viewer)


@router.get("/opportunities/cities", response_model=list[CityCount])
async def cities(db: DB) -> list[CityCount]:
    """#70 live jobs per city (for the jobs map)."""
    return await OpportunityService(db).cities()


@router.get("/opportunities/for-me", response_model=list[OpportunityOut])
async def for_me(user: CurrentUser, db: DB) -> list[OpportunityOut]:
    """#23 jobs for you: newest jobs in your fields."""
    return await OpportunityService(db).for_me(user)


@router.get("/opportunities/{opportunity_id}/similar", response_model=list[OpportunityOut])
async def similar(opportunity_id: uuid.UUID, db: DB, viewer: OptionalUser) -> list[OpportunityOut]:
    """#67 similar jobs on each job page."""
    return await OpportunityService(db).similar(opportunity_id, viewer)


# ---- member: apply and track (#65) ----
@router.post(
    "/opportunities/{opportunity_id}/apply",
    response_model=ApplicationOut,
    dependencies=[Depends(rate_limit("apply", 30, 3600))],
)
async def apply(opportunity_id: uuid.UUID, data: ApplyIn, user: CurrentUser, db: DB) -> ApplicationOut:
    return await ApplicationService(db).apply(user, opportunity_id, data)


@router.get("/applications", response_model=list[ApplicationOut])
async def my_applications(user: CurrentUser, db: DB) -> list[ApplicationOut]:
    return await ApplicationService(db).mine(user)


@router.post("/applications/{application_id}/withdraw", response_model=list[ApplicationOut])
async def withdraw(application_id: uuid.UUID, user: CurrentUser, db: DB) -> list[ApplicationOut]:
    return await ApplicationService(db).withdraw(user, application_id)


# ---- company: applicants, shortlist, notes ----
@router.get("/opportunities/mine/{opportunity_id}/applicants", response_model=list[ApplicantOut])
async def applicants(opportunity_id: uuid.UUID, user: Applicants, db: DB) -> list[ApplicantOut]:
    return await ApplicationService(db).applicants(user, opportunity_id)


@router.patch("/applicants/{application_id}", response_model=list[ApplicantOut])
async def set_applicant_status(application_id: uuid.UUID, data: ApplicantStatusIn, user: Applicants, db: DB) -> list[ApplicantOut]:
    return await ApplicationService(db).set_status(user, application_id, data)


@router.get("/company/shortlist", response_model=list[ShortlistItem])
async def shortlist(user: Talent, db: DB) -> list[ShortlistItem]:
    return await ApplicationService(db).shortlist(user)


@router.post("/company/shortlist/{candidate_id}", response_model=list[ShortlistItem])
async def set_shortlist(candidate_id: uuid.UUID, user: Talent, db: DB, on: bool = True) -> list[ShortlistItem]:
    return await ApplicationService(db).set_shortlist(user, candidate_id, on)


@router.get("/company/notes/{candidate_id}", response_model=list[NoteOut])
async def notes(candidate_id: uuid.UUID, user: Talent, db: DB) -> list[NoteOut]:
    return await ApplicationService(db).notes(user, candidate_id)


@router.post("/company/notes/{candidate_id}", response_model=list[NoteOut], status_code=status.HTTP_201_CREATED)
async def add_note(candidate_id: uuid.UUID, data: NoteIn, user: Talent, db: DB) -> list[NoteOut]:
    return await ApplicationService(db).add_note(user, candidate_id, data)


@router.delete("/company/notes/item/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_note(note_id: uuid.UUID, user: Talent, db: DB) -> Response:
    ensure_company(user, "jobs.delete")
    await ApplicationService(db).delete_note(user, note_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---- #68 saved searches ----
class NotifyIn(APIModel):
    notify: bool


@router.get("/saved-searches", response_model=list[SavedSearchOut])
async def searches(user: CurrentUser, db: DB) -> list[SavedSearchOut]:
    return await ApplicationService(db).searches(user)


@router.post("/saved-searches", response_model=list[SavedSearchOut], status_code=status.HTTP_201_CREATED)
async def add_search(data: SavedSearchIn, user: CurrentUser, db: DB) -> list[SavedSearchOut]:
    return await ApplicationService(db).add_search(user, data)


@router.patch("/saved-searches/{search_id}", response_model=list[SavedSearchOut])
async def update_search(search_id: uuid.UUID, data: NotifyIn, user: CurrentUser, db: DB) -> list[SavedSearchOut]:
    return await ApplicationService(db).update_search(user, search_id, data.notify)


@router.delete("/saved-searches/{search_id}", response_model=list[SavedSearchOut])
async def delete_search(search_id: uuid.UUID, user: CurrentUser, db: DB) -> list[SavedSearchOut]:
    return await ApplicationService(db).delete_search(user, search_id)


# ---- admin: #69 pin, #123 share text ----
class PinIn(APIModel):
    value: bool


@router.patch("/admin/opportunities/{opportunity_id}/pin", status_code=status.HTTP_204_NO_CONTENT)
async def pin(opportunity_id: uuid.UUID, data: PinIn, admin: OppFeature, db: DB) -> Response:
    from app.core.clock import utcnow
    from app.models import Opportunity
    from app.services.audit import log_action

    o = await db.get(Opportunity, opportunity_id)
    if o is None:
        raise NotFound("Opportunity not found.")
    o.pinned_at = utcnow() if data.value else None
    log_action(db, admin, "opportunity.pin" if data.value else "opportunity.unpin", "opportunity", o.id,
               f'{"Pinned" if data.value else "Unpinned"} "{o.title}"')
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/admin/opportunities/{opportunity_id}/share-text")
async def share_text(opportunity_id: uuid.UUID, admin: OppView, db: DB) -> dict[str, str]:
    """#123 a ready-made post to paste into the WhatsApp Channel."""
    from app.models import Opportunity
    from app.services.opportunity_events import share_text as make

    o = await db.get(Opportunity, opportunity_id)
    if o is None:
        raise NotFound("Opportunity not found.")
    return {"text": make(o)}

