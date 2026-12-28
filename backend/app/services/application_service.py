"""#65 applications: members apply on the site, track status; companies see applicants, shortlist,
invite to interviews (#43), keep private notes (#103) and a talent shortlist (#102). Also #68 saved searches."""

import uuid

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.clock import today_local, utcnow
from app.core.errors import BadRequest, Forbidden, NotFound
from app.models import Application, CandidateNote, Opportunity, SavedSearch, TalentShortlist, User
from app.models.enums import AccountStatus, Role
from app.repositories.activity_repo import ActivityRepository
from app.repositories.opportunity_repo import OpportunityRepository
from app.schemas.application import (
    ApplicantOut,
    ApplicantStatusIn,
    ApplicationOut,
    ApplyIn,
    NoteIn,
    NoteOut,
    ShortlistItem,
)
from app.schemas.opportunity import SavedSearchIn, SavedSearchOut
from app.services.access import passed_test_score
from app.services.inbox_service import people, person_ref
from app.services.notify import add_notification

MEMBER_ROLES = frozenset({Role.STUDENT, Role.PROFESSIONAL, Role.FREELANCER, Role.CLIENT})
STATUS_TEXT = {
    "shortlisted": "You are shortlisted",
    "interview": "You are invited to an interview",
    "offer": "You received an offer",
    "selected": "You are selected",
    "rejected": "Application update",
}


def _skills(u: User) -> list[str]:
    return [s["name"] for s in (u.profile.skills if u.profile else [])][:8]


class ApplicationService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.opps = OpportunityRepository(session)

    # ---------------- member ----------------
    async def apply(self, user: User, opportunity_id: uuid.UUID, data: ApplyIn) -> ApplicationOut:
        if user.role not in MEMBER_ROLES:
            raise Forbidden("Only member accounts can apply.")
        o = await self.opps.get_live(opportunity_id, today_local())
        if o is None:
            raise NotFound("Opportunity not found.")
        score = None
        if o.hiring_process in ("test", "test_and_interview") and o.test_id:
            score = await passed_test_score(self.session, user.id, o.test_id)
            if score is None:
                raise BadRequest("This job needs a skill test first. Pass the test, then apply.")
        existing = (await self.session.execute(
            select(Application).where(Application.opportunity_id == o.id, Application.user_id == user.id)
        )).scalar_one_or_none()
        cv = user.profile.cv_id if (data.share_cv and user.profile) else None
        if existing is None:
            existing = Application(opportunity_id=o.id, user_id=user.id, status="test_taken" if score is not None else "applied",
                                   message=data.message, cv_id=cv, test_score=score)
            self.session.add(existing)
            target = o.company_id or o.posted_by
            add_notification(self.session, target, "new_applicant", f"New applicant for {o.title}: {user.full_name}",
                             None, f"/dashboard/company/applicants/{o.id}")
        else:
            if existing.status == "withdrawn":
                existing.status = "applied"
            existing.message = data.message or existing.message
            existing.cv_id = cv or existing.cv_id
            if score is not None:
                existing.test_score = score
        await ActivityRepository(self.session).record_click(user.id, o.id)
        # Fix List 2 #26: applying counts for the daily streak.
        from app.services.phase4_service import record_activity

        await record_activity(self.session, user.id, "applied")
        try:
            await self.session.commit()
        except IntegrityError:
            await self.session.rollback()
        return (await self.mine(user, only=o.id))[0]

    async def mine(self, user: User, only: uuid.UUID | None = None) -> list[ApplicationOut]:
        stmt = (
            select(Application, Opportunity)
            .join(Opportunity, Opportunity.id == Application.opportunity_id)
            .where(Application.user_id == user.id)
            .order_by(Application.created_at.desc())
            .limit(200)
        )
        if only:
            stmt = stmt.where(Application.opportunity_id == only)
        return [
            ApplicationOut(
                id=a.id, opportunity_id=o.id, title=o.title, company_name=o.company_name,
                opportunity_status=o.status.value, apply_link=o.apply_link, status=a.status, test_score=a.test_score,
                interview=a.interview, created_at=a.created_at, updated_at=a.updated_at,
            )
            for a, o in (await self.session.execute(stmt)).all()
        ]

    async def withdraw(self, user: User, application_id: uuid.UUID) -> list[ApplicationOut]:
        a = await self.session.get(Application, application_id)
        if a is None or a.user_id != user.id:
            raise NotFound("Application not found.")
        a.status = "withdrawn"
        a.status_changed_at = utcnow()
        await self.session.commit()
        return await self.mine(user)

    # ---------------- company ----------------
    async def _own_opp(self, company: User, opportunity_id: uuid.UUID) -> Opportunity:
        o = await self.opps.get_owned(opportunity_id, company.company_id)
        if o is None:
            raise NotFound("Opportunity not found.")
        return o

    async def applicants(self, company: User, opportunity_id: uuid.UUID) -> list[ApplicantOut]:
        o = await self._own_opp(company, opportunity_id)
        rows = (await self.session.execute(
            select(Application).where(Application.opportunity_id == o.id, Application.status != "withdrawn")
            .order_by(Application.test_score.desc().nulls_last(), Application.created_at)
        )).scalars().all()
        users = await people(self.session, {a.user_id for a in rows})
        shortlisted = set((await self.session.execute(
            select(TalentShortlist.candidate_id).where(TalentShortlist.company_id == company.company_id)
        )).scalars().all())
        notes = dict((await self.session.execute(
            select(CandidateNote.candidate_id, func.count()).where(CandidateNote.company_id == company.company_id)
            .group_by(CandidateNote.candidate_id)
        )).all())
        out = []
        for a in rows:
            u = users.get(a.user_id)
            if u is None:
                continue
            out.append(ApplicantOut(
                id=a.id, person=person_ref(u), headline=u.profile.headline if u.profile else None,
                city=u.profile.city if u.profile else None, skills=_skills(u), message=a.message, cv_id=a.cv_id,
                status=a.status, test_score=a.test_score, interview=a.interview, created_at=a.created_at,
                shortlisted=a.user_id in shortlisted, notes=int(notes.get(a.user_id, 0)),
            ))
        return out

    async def set_status(self, company: User, application_id: uuid.UUID, data: ApplicantStatusIn) -> list[ApplicantOut]:
        a = await self.session.get(Application, application_id)
        if a is None:
            raise NotFound("Application not found.")
        o = await self._own_opp(company, a.opportunity_id)
        a.status = data.status
        a.status_changed_at = utcnow()
        body = None
        if data.status == "interview" and data.interview:
            a.interview = data.interview.model_dump(mode="json")
            when = data.interview.at.strftime("%d %b %Y, %I:%M %p")
            body = f"{when} · {'Online' if data.interview.mode == 'online' else 'At the office'}: {data.interview.place_or_link}"
        add_notification(self.session, a.user_id, f"application_{data.status}", f"{STATUS_TEXT[data.status]}: {o.title}",
                         body, "/dashboard/applications")
        await self.session.commit()
        if data.status == "interview" and data.interview:
            # The invite also goes to the Messages inbox (#42) so they can reply there.
            from app.services.inbox_service import InboxService

            text = (f"Interview invitation for {o.title} ({o.company_name})\n{body}"
                    + (f"\n{data.interview.note}" if data.interview.note else ""))
            await InboxService(self.session).start(company, a.user_id, text)
        return await self.applicants(company, o.id)

    # ---------------- #102 shortlist, #103 notes ----------------
    async def _candidate(self, candidate_id: uuid.UUID) -> User:
        u = (await self.session.execute(select(User).options(selectinload(User.profile)).where(User.id == candidate_id))).scalar_one_or_none()
        if u is None or u.role not in MEMBER_ROLES or u.status != AccountStatus.ACTIVE:
            raise NotFound("Member not found.")
        return u

    async def shortlist(self, company: User) -> list[ShortlistItem]:
        rows = (await self.session.execute(
            select(TalentShortlist).where(TalentShortlist.company_id == company.company_id).order_by(TalentShortlist.created_at.desc())
        )).scalars().all()
        users = await people(self.session, {r.candidate_id for r in rows})
        return [
            ShortlistItem(person=person_ref(u), headline=u.profile.headline if u.profile else None,
                          city=u.profile.city if u.profile else None, skills=_skills(u), created_at=r.created_at)
            for r in rows if (u := users.get(r.candidate_id))
        ]

    async def set_shortlist(self, company: User, candidate_id: uuid.UUID, on: bool) -> list[ShortlistItem]:
        await self._candidate(candidate_id)
        if on:
            await self.session.execute(insert(TalentShortlist).values(company_id=company.company_id, candidate_id=candidate_id).on_conflict_do_nothing())
        else:
            await self.session.execute(delete(TalentShortlist).where(TalentShortlist.company_id == company.company_id, TalentShortlist.candidate_id == candidate_id))
        await self.session.commit()
        return await self.shortlist(company)

    async def notes(self, company: User, candidate_id: uuid.UUID) -> list[NoteOut]:
        rows = (await self.session.execute(
            select(CandidateNote, User.full_name).outerjoin(User, User.id == CandidateNote.author_id)
            .where(CandidateNote.company_id == company.company_id, CandidateNote.candidate_id == candidate_id)
            .order_by(CandidateNote.created_at.desc())
        )).all()
        return [NoteOut(id=n.id, body=n.body, author_name=name, created_at=n.created_at) for n, name in rows]

    async def add_note(self, company: User, candidate_id: uuid.UUID, data: NoteIn) -> list[NoteOut]:
        await self._candidate(candidate_id)
        self.session.add(CandidateNote(company_id=company.company_id, candidate_id=candidate_id, author_id=company.id, body=data.body))
        await self.session.commit()
        return await self.notes(company, candidate_id)

    async def delete_note(self, company: User, note_id: uuid.UUID) -> None:
        n = await self.session.get(CandidateNote, note_id)
        if n is None or n.company_id != company.company_id:
            raise NotFound("Note not found.")
        await self.session.delete(n)
        await self.session.commit()

    # ---------------- #68 saved searches ----------------
    async def searches(self, user: User) -> list[SavedSearchOut]:
        rows = (await self.session.execute(
            select(SavedSearch).where(SavedSearch.user_id == user.id).order_by(SavedSearch.created_at.desc())
        )).scalars().all()
        return [SavedSearchOut.model_validate(r) for r in rows]

    async def add_search(self, user: User, data: SavedSearchIn) -> list[SavedSearchOut]:
        count = (await self.session.execute(select(func.count()).where(SavedSearch.user_id == user.id))).scalar_one()
        if count >= 20:
            raise BadRequest("You can save up to 20 searches.")
        q = {k: v for k, v in data.query.model_dump(mode="json").items() if v not in (None, "")}
        self.session.add(SavedSearch(user_id=user.id, name=data.name, query=q, notify=data.notify))
        await self.session.commit()
        return await self.searches(user)

    async def update_search(self, user: User, search_id: uuid.UUID, notify: bool) -> list[SavedSearchOut]:
        s = await self.session.get(SavedSearch, search_id)
        if s is None or s.user_id != user.id:
            raise NotFound("Saved search not found.")
        s.notify = notify
        await self.session.commit()
        return await self.searches(user)

    async def delete_search(self, user: User, search_id: uuid.UUID) -> list[SavedSearchOut]:
        await self.session.execute(delete(SavedSearch).where(SavedSearch.id == search_id, SavedSearch.user_id == user.id))
        await self.session.commit()
        return await self.searches(user)
