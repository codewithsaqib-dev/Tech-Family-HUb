import uuid
from typing import Literal

from fastapi import APIRouter, Depends, status

from app.core.deps import DB, CurrentUser, OptionalUser, Perm

# Fix List 2 #2: events are their own area now (was part of Content).
EventsView = Perm("events.view")
EventsManage = Perm("events.manage")
EventsCheckin = Perm("events.checkin")
from app.core.rate_limit import rate_limit
from app.schemas.common import APIModel
from app.schemas.event import (
    CertificateOut,
    CheckinIn,
    CheckinOut,
    EventIn,
    EventOut,
    GalleryIn,
    JudgeIn,
    RegisterIn,
    RegistrationOut,
    ScoreIn,
    SubmissionIn,
    TeamIn,
    TeamOut,
)
from app.services.event_service import EventService

router = APIRouter(tags=["events"])


class CodeIn(APIModel):
    code: str


class OnIn(APIModel):
    on: bool = True


@router.get("/events", response_model=list[EventOut])
async def events(db: DB, viewer: OptionalUser, when: Literal["upcoming", "past", "recordings", "all"] = "upcoming",
                 kind: Literal["session", "workshop", "webinar", "hackathon", "meetup"] | None = None) -> list[EventOut]:
    return await EventService(db).browse(viewer, when, kind)


@router.get("/events/mine", response_model=list[EventOut])
async def my_events(user: CurrentUser, db: DB) -> list[EventOut]:
    return await EventService(db).mine(user)


@router.get("/events/{slug}", response_model=EventOut)
async def event(slug: str, db: DB, viewer: OptionalUser) -> EventOut:
    return await EventService(db).get(slug, viewer)


@router.post("/events/{slug}/register", response_model=EventOut, dependencies=[Depends(rate_limit("event_register", 30, 3600))])
async def register(slug: str, data: RegisterIn, user: CurrentUser, db: DB) -> EventOut:
    return await EventService(db).register(user, slug, data)


@router.post("/events/{slug}/cancel", response_model=EventOut)
async def cancel(slug: str, user: CurrentUser, db: DB) -> EventOut:
    return await EventService(db).cancel(user, slug)


@router.get("/certificates/{code}", response_model=CertificateOut)
async def certificate(code: str, db: DB) -> CertificateOut:
    """#76 anyone can check a certificate code."""
    return await EventService(db).certificate(code)


# ---- hackathons ----
@router.get("/events/{slug}/teams", response_model=list[TeamOut])
async def teams(slug: str, db: DB, viewer: OptionalUser) -> list[TeamOut]:
    return await EventService(db).teams(slug, viewer)


@router.post("/events/{slug}/teams", response_model=list[TeamOut], status_code=status.HTTP_201_CREATED)
async def create_team(slug: str, data: TeamIn, user: CurrentUser, db: DB) -> list[TeamOut]:
    return await EventService(db).create_team(user, slug, data)


@router.post("/events/{slug}/teams/join", response_model=list[TeamOut])
async def join_team(slug: str, data: CodeIn, user: CurrentUser, db: DB) -> list[TeamOut]:
    return await EventService(db).join_team(user, slug, data.code)


@router.post("/events/{slug}/submission", response_model=list[TeamOut])
async def submit(slug: str, data: SubmissionIn, user: CurrentUser, db: DB) -> list[TeamOut]:
    return await EventService(db).submit(user, slug, data)


@router.post("/teams/{team_id}/score", status_code=status.HTTP_204_NO_CONTENT)
async def score(team_id: uuid.UUID, data: ScoreIn, user: CurrentUser, db: DB) -> None:
    await EventService(db).score(user, team_id, data)


# ---- admin ----
@router.post("/admin/events", response_model=EventOut, status_code=status.HTTP_201_CREATED)
async def create_event(data: EventIn, admin: EventsManage, db: DB) -> EventOut:
    return await EventService(db).save(admin, data, None)


@router.put("/admin/events/{event_id}", response_model=EventOut)
async def update_event(event_id: uuid.UUID, data: EventIn, admin: EventsManage, db: DB) -> EventOut:
    return await EventService(db).save(admin, data, event_id)


@router.put("/admin/events/{event_id}/gallery", response_model=EventOut)
async def gallery(event_id: uuid.UUID, data: GalleryIn, admin: EventsManage, db: DB) -> EventOut:
    return await EventService(db).set_gallery(admin, event_id, data.gallery_ids)


@router.get("/admin/events/{event_id}/registrations", response_model=list[RegistrationOut])
async def registrations(event_id: uuid.UUID, admin: EventsView, db: DB) -> list[RegistrationOut]:
    return await EventService(db).registrations(event_id)


@router.post("/admin/events/{event_id}/checkin", response_model=CheckinOut)
async def checkin(event_id: uuid.UUID, data: CheckinIn, admin: EventsCheckin, db: DB) -> CheckinOut:
    """#84 scan the QR code (or type the code) at the door."""
    return await EventService(db).checkin(admin, event_id, data.code)


@router.get("/admin/events/{event_id}/judges", response_model=list[str])
async def judges(event_id: uuid.UUID, admin: EventsView, db: DB) -> list[str]:
    return await EventService(db).judges(event_id)


@router.post("/admin/events/{event_id}/judges", response_model=list[str])
async def add_judge(event_id: uuid.UUID, data: JudgeIn, admin: EventsManage, db: DB) -> list[str]:
    return await EventService(db).add_judge(admin, event_id, data.email)


@router.post("/admin/events/{event_id}/results", response_model=EventOut)
async def publish_results(event_id: uuid.UUID, data: OnIn, admin: EventsManage, db: DB) -> EventOut:
    return await EventService(db).publish_results(admin, event_id, data.on)

