"""#12 events, #76 certificates, #84 check-in, #86 gallery, #90 volunteers, #83 hackathons."""

import secrets
import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import utcnow
from app.core.errors import BadRequest, Conflict, Forbidden, NotFound
from app.models import Event, EventJudge, EventRegistration, HackScore, HackTeam, Upload, User
from app.models.enums import AccountStatus, AdminPermission
from app.repositories.user_repo import UserRepository
from app.schemas.event import (
    CertificateOut,
    CheckinOut,
    EventIn,
    EventOut,
    MyRegistration,
    RegisterIn,
    RegistrationOut,
    ScoreIn,
    SubmissionIn,
    TeamIn,
    TeamOut,
)
from app.services.audit import log_action
from app.services.community_service import award
from app.services.inbox_service import people, person_ref
from app.services.notify import add_notification

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def code(n: int = 10) -> str:
    return "".join(secrets.choice(ALPHABET) for _ in range(n))


def is_content_admin(user: User | None) -> bool:
    return bool(user and user.can(AdminPermission.EVENTS))


class EventService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def _count(self, event_id: uuid.UUID) -> int:
        return int((await self.session.execute(select(func.count()).where(
            EventRegistration.event_id == event_id, EventRegistration.status == "registered", EventRegistration.role == "attendee"))).scalar_one())

    async def _out(self, e: Event, viewer: User | None) -> EventOut:
        n = await self._count(e.id)
        me = None
        if viewer:
            r = (await self.session.execute(select(EventRegistration).where(
                EventRegistration.event_id == e.id, EventRegistration.user_id == viewer.id))).scalar_one_or_none()
            if r:
                me = MyRegistration(role=r.role, status=r.status, checkin_code=r.checkin_code, checked_in_at=r.checked_in_at, certificate_code=r.certificate_code)
        judge = bool(viewer and await self.session.get(EventJudge, (e.id, viewer.id)))
        registered = me is not None and me.status == "registered"
        return EventOut(
            id=e.id, slug=e.slug, title=e.title, kind=e.kind, description=e.description, starts_at=e.starts_at, ends_at=e.ends_at,
            location=e.location, city=e.city, cover_id=e.cover_id, capacity=e.capacity, status=e.status, recording_url=e.recording_url,
            volunteers_needed=e.volunteers_needed, certificates_enabled=e.certificates_enabled, gallery_ids=e.gallery_ids,
            results_published=e.results_published, registered=n, is_full=bool(e.capacity and n >= e.capacity),
            online_link=e.online_link if (registered or is_content_admin(viewer)) else None, me=me, is_judge=judge,
            organizer=e.organizer, external_url=e.external_url, field=e.field,
        )

    async def browse(self, viewer: User | None, when: str, kind: str | None) -> list[EventOut]:
        now = utcnow()
        stmt = select(Event)
        if not (is_content_admin(viewer) and when == "all"):
            stmt = stmt.where(Event.status != "draft")
        if when == "upcoming":
            stmt = stmt.where(Event.ends_at >= now).order_by(Event.starts_at)
        elif when == "past":
            stmt = stmt.where(Event.ends_at < now).order_by(Event.starts_at.desc())
        elif when == "recordings":
            stmt = stmt.where(Event.recording_url.is_not(None)).order_by(Event.starts_at.desc())
        else:
            stmt = stmt.order_by(Event.starts_at.desc())
        if kind:
            stmt = stmt.where(Event.kind == kind)
        return [await self._out(e, viewer) for e in (await self.session.execute(stmt.limit(100))).scalars().all()]

    async def _by_slug(self, slug: str, viewer: User | None) -> Event:
        e = (await self.session.execute(select(Event).where(Event.slug == slug.lower()))).scalar_one_or_none()
        if e is None or (e.status == "draft" and not is_content_admin(viewer)):
            raise NotFound("Event not found.")
        return e

    async def get(self, slug: str, viewer: User | None) -> EventOut:
        return await self._out(await self._by_slug(slug, viewer), viewer)

    async def mine(self, user: User) -> list[EventOut]:
        ids = (await self.session.execute(select(EventRegistration.event_id).where(EventRegistration.user_id == user.id, EventRegistration.status == "registered"))).scalars().all()
        rows = (await self.session.execute(select(Event).where(Event.id.in_(ids)).order_by(Event.starts_at.desc()))).scalars().all() if ids else []
        return [await self._out(e, user) for e in rows]

    # ---- admin ----
    async def save(self, admin: User, data: EventIn, event_id: uuid.UUID | None) -> EventOut:
        if data.cover_id:
            up = await self.session.get(Upload, data.cover_id)
            if up is None or not up.is_public:
                raise BadRequest("Upload the cover image first.")
        dup = (await self.session.execute(select(Event.id).where(Event.slug == data.slug, Event.id != (event_id or uuid.uuid4())))).first()
        if dup:
            raise Conflict("This event link is taken.")
        if event_id:
            e = await self.session.get(Event, event_id)
            if e is None:
                raise NotFound("Event not found.")
            was = e.status
            for k, v in data.model_dump().items():
                setattr(e, k, v)
            if was != "cancelled" and e.status == "cancelled":
                ids = (await self.session.execute(select(EventRegistration.user_id).where(EventRegistration.event_id == e.id, EventRegistration.status == "registered"))).scalars().all()
                for uid in ids:
                    add_notification(self.session, uid, "event_cancelled", f"Cancelled: {e.title}", None, f"/events/{e.slug}")
        else:
            e = Event(**data.model_dump(), created_by=admin.id)
            self.session.add(e)
        log_action(self.session, admin, "event.save", "event", None, f"Saved event {data.title} ({data.status})")
        await self.session.commit()
        if e.status == "published":
            from app.services import facebook

            if facebook.enabled():
                import asyncio

                from app.core.config import settings

                asyncio.get_running_loop().create_task(facebook.post_to_page(
                    f"📅 {e.title}\n{e.starts_at:%d %b %Y}\nRegister: {settings.API_PUBLIC_URL.rstrip('/')}/events/{e.slug}"))
        return await self._out(e, admin)

    async def set_gallery(self, admin: User, event_id: uuid.UUID, ids: list[uuid.UUID]) -> EventOut:
        e = await self.session.get(Event, event_id)
        if e is None:
            raise NotFound("Event not found.")
        for fid in ids:
            up = await self.session.get(Upload, fid)
            if up is None or up.kind != "event_photo":
                raise BadRequest("Upload the photos first.")
        e.gallery_ids = ids
        await self.session.commit()
        return await self._out(e, admin)

    async def registrations(self, event_id: uuid.UUID) -> list[RegistrationOut]:
        rows = (await self.session.execute(select(EventRegistration).where(EventRegistration.event_id == event_id).order_by(EventRegistration.created_at))).scalars().all()
        users = await people(self.session, {r.user_id for r in rows})
        return [RegistrationOut(id=r.id, person=person_ref(users[r.user_id]), email=users[r.user_id].email, role=r.role, status=r.status,
                                checkin_code=r.checkin_code, checked_in_at=r.checked_in_at, note=r.note, created_at=r.created_at)
                for r in rows if r.user_id in users]

    async def checkin(self, admin: User, event_id: uuid.UUID, raw: str) -> CheckinOut:
        c = raw.strip().upper().removeprefix("THF-")
        r = (await self.session.execute(select(EventRegistration).where(EventRegistration.event_id == event_id, EventRegistration.checkin_code == c))).scalar_one_or_none()
        if r is None or r.status != "registered":
            raise NotFound("No registration with this code for this event.")
        e = await self.session.get(Event, event_id)
        u = await self.session.get(User, r.user_id)
        assert e is not None and u is not None
        already = r.checked_in_at is not None
        if not already:
            r.checked_in_at = utcnow()
            await award(self.session, r.user_id, "event_attended", e.id)
            if e.certificates_enabled and not r.certificate_code:
                r.certificate_code = code(12)
                add_notification(self.session, r.user_id, "certificate", f"Your certificate for {e.title} is ready", None, f"/certificates/{r.certificate_code}")
            await self.session.commit()
        return CheckinOut(ok=True, name=u.full_name, role=r.role, already=already)

    # ---- members ----
    async def register(self, user: User, slug: str, data: RegisterIn) -> EventOut:
        e = await self._by_slug(slug, user)
        if e.status != "published" or e.ends_at < utcnow():
            raise BadRequest("Registration is closed.")
        if data.role == "volunteer" and not e.volunteers_needed:
            raise BadRequest("This event does not need volunteers.")
        r = (await self.session.execute(select(EventRegistration).where(EventRegistration.event_id == e.id, EventRegistration.user_id == user.id))).scalar_one_or_none()
        if data.role == "attendee" and e.capacity and await self._count(e.id) >= e.capacity and not (r and r.status == "registered"):
            raise BadRequest("This event is full.")
        if r:
            r.status, r.role, r.note = "registered", data.role, data.note
        else:
            self.session.add(EventRegistration(event_id=e.id, user_id=user.id, role=data.role, note=data.note, checkin_code=code()))
        try:
            await self.session.commit()
        except IntegrityError:
            await self.session.rollback()
            raise Conflict("Please try again.") from None
        return await self._out(e, user)

    async def cancel(self, user: User, slug: str) -> EventOut:
        e = await self._by_slug(slug, user)
        r = (await self.session.execute(select(EventRegistration).where(EventRegistration.event_id == e.id, EventRegistration.user_id == user.id))).scalar_one_or_none()
        if r and not r.checked_in_at:
            r.status = "cancelled"
            await self.session.commit()
        return await self._out(e, user)

    async def certificate(self, cert_code: str) -> CertificateOut:
        r = (await self.session.execute(select(EventRegistration).where(EventRegistration.certificate_code == cert_code.strip().upper()))).scalar_one_or_none()
        if r is None or r.checked_in_at is None:
            # Fix List 2 #24: the same verify page also checks internship certificates.
            from app.services.phase4_service import internship_certificate

            found = await internship_certificate(self.session, cert_code)
            if found is None:
                raise NotFound("No certificate with this code.")
            return found
        e = await self.session.get(Event, r.event_id)
        u = await self.session.get(User, r.user_id)
        assert e is not None and u is not None
        return CertificateOut(code=r.certificate_code or "", name=u.full_name, event_title=e.title, event_kind=e.kind,
                              event_date=e.starts_at, role=r.role, issued_at=r.checked_in_at)

    # ---- hackathons (#83) ----
    async def _hackathon(self, slug: str, viewer: User | None) -> Event:
        e = await self._by_slug(slug, viewer)
        if e.kind != "hackathon":
            raise BadRequest("This is not a hackathon.")
        return e

    async def _registered(self, e: Event, user: User) -> None:
        r = (await self.session.execute(select(EventRegistration.id).where(
            EventRegistration.event_id == e.id, EventRegistration.user_id == user.id, EventRegistration.status == "registered"))).first()
        if r is None:
            raise Forbidden("Register for the hackathon first.")

    async def _my_team(self, e: Event, user: User) -> HackTeam | None:
        teams = (await self.session.execute(select(HackTeam).where(HackTeam.event_id == e.id))).scalars().all()
        return next((t for t in teams if t.leader_id == user.id or user.id in t.member_ids), None)

    async def teams(self, slug: str, viewer: User | None) -> list[TeamOut]:
        e = await self._hackathon(slug, viewer)
        teams = list((await self.session.execute(select(HackTeam).where(HackTeam.event_id == e.id).order_by(HackTeam.created_at))).scalars().all())
        ids: set[uuid.UUID] = set()
        for t in teams:
            ids |= {t.leader_id, *t.member_ids}
        users = await people(self.session, ids)
        avgs = dict((await self.session.execute(select(HackScore.team_id, func.avg(HackScore.score)).group_by(HackScore.team_id))).all())
        judge = bool(viewer and await self.session.get(EventJudge, (e.id, viewer.id)))
        mine_scores: dict[uuid.UUID, int] = {}
        if judge and viewer:
            mine_scores = dict((await self.session.execute(select(HackScore.team_id, HackScore.score).where(HackScore.judge_id == viewer.id))).all())
        show_scores = e.results_published or is_content_admin(viewer)
        ranked = sorted([t for t in teams if t.id in avgs], key=lambda t: -float(avgs[t.id]))
        out = []
        for t in teams:
            member = viewer is not None and (viewer.id == t.leader_id or viewer.id in t.member_ids)
            out.append(TeamOut(
                id=t.id, name=t.name, leader=person_ref(users[t.leader_id]),
                members=[person_ref(users[m]) for m in t.member_ids if m in users],
                join_code=t.join_code if member else None, project_title=t.project_title,
                project_description=t.project_description, repo_url=t.repo_url, demo_url=t.demo_url, submitted_at=t.submitted_at,
                average=round(float(avgs[t.id]), 1) if show_scores and t.id in avgs else None,
                rank=ranked.index(t) + 1 if show_scores and t in ranked else None, my_score=mine_scores.get(t.id),
            ))
        if show_scores:
            out.sort(key=lambda t: (t.rank is None, t.rank or 0))
        return out

    async def create_team(self, user: User, slug: str, data: TeamIn) -> list[TeamOut]:
        e = await self._hackathon(slug, user)
        await self._registered(e, user)
        if await self._my_team(e, user):
            raise Conflict("You are already in a team.")
        try:
            self.session.add(HackTeam(event_id=e.id, name=data.name, leader_id=user.id, member_ids=[], join_code=code(8)))
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise Conflict("A team with this name exists.") from exc
        return await self.teams(slug, user)

    async def join_team(self, user: User, slug: str, join_code: str) -> list[TeamOut]:
        e = await self._hackathon(slug, user)
        await self._registered(e, user)
        if await self._my_team(e, user):
            raise Conflict("You are already in a team.")
        t = (await self.session.execute(select(HackTeam).where(HackTeam.event_id == e.id, HackTeam.join_code == join_code.strip().upper()))).scalar_one_or_none()
        if t is None:
            raise NotFound("Wrong team code.")
        if len(t.member_ids) >= 5:
            raise BadRequest("Teams can have up to 6 people.")
        t.member_ids = [*t.member_ids, user.id]
        add_notification(self.session, t.leader_id, "team_join", f"{user.full_name} joined your team {t.name}", None, f"/events/{e.slug}")
        await self.session.commit()
        return await self.teams(slug, user)

    async def submit(self, user: User, slug: str, data: SubmissionIn) -> list[TeamOut]:
        e = await self._hackathon(slug, user)
        t = await self._my_team(e, user)
        if t is None or t.leader_id != user.id:
            raise Forbidden("Only the team leader submits the project.")
        if e.results_published:
            raise BadRequest("Results are already published.")
        t.project_title, t.project_description, t.repo_url, t.demo_url = data.project_title, data.project_description, data.repo_url, data.demo_url
        t.submitted_at = utcnow()
        await self.session.commit()
        return await self.teams(slug, user)

    async def add_judge(self, admin: User, event_id: uuid.UUID, email: str) -> list[str]:
        u = await UserRepository(self.session).get_by_email(email)
        if u is None or u.status != AccountStatus.ACTIVE:
            raise NotFound("No active account with this email.")
        self.session.add(EventJudge(event_id=event_id, user_id=u.id))
        try:
            await self.session.flush()
        except IntegrityError:
            await self.session.rollback()
        e = await self.session.get(Event, event_id)
        if e:
            add_notification(self.session, u.id, "judge", f"You are a judge for {e.title}", None, f"/events/{e.slug}")
        await self.session.commit()
        return await self.judges(event_id)

    async def judges(self, event_id: uuid.UUID) -> list[str]:
        rows = (await self.session.execute(select(User.full_name).join(EventJudge, EventJudge.user_id == User.id).where(EventJudge.event_id == event_id))).scalars().all()
        return list(rows)

    async def score(self, judge: User, team_id: uuid.UUID, data: ScoreIn) -> None:
        t = await self.session.get(HackTeam, team_id)
        if t is None or await self.session.get(EventJudge, (t.event_id, judge.id)) is None:
            raise Forbidden("Only judges of this hackathon can score.")
        if t.submitted_at is None:
            raise BadRequest("This team has not submitted a project.")
        existing = await self.session.get(HackScore, (t.id, judge.id))
        if existing:
            existing.score, existing.comment = data.score, data.comment
        else:
            self.session.add(HackScore(team_id=t.id, judge_id=judge.id, score=data.score, comment=data.comment))
        await self.session.commit()

    async def publish_results(self, admin: User, event_id: uuid.UUID, on: bool) -> EventOut:
        e = await self.session.get(Event, event_id)
        if e is None:
            raise NotFound("Event not found.")
        e.results_published = on
        log_action(self.session, admin, "hackathon.results", "event", e.id, f"{'Published' if on else 'Hid'} results of {e.title}")
        await self.session.commit()
        return await self._out(e, admin)
