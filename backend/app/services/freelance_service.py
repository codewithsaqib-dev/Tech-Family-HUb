"""#95 client projects, #96 proposals, #97 gigs, #98 reviews, #99 availability, #100 invoices.

Money changes hands outside the site; the site only connects people and keeps a record.
"""

import uuid
from typing import Any

from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import today_local, utcnow
from app.core.errors import BadRequest, Conflict, Forbidden, NotFound
from app.models import (
    Availability,
    ClientProject,
    FreelanceReview,
    Gig,
    GigOrder,
    Invoice,
    Proposal,
    Upload,
    User,
)
from app.models.enums import AdminPermission, Role
from app.schemas.freelance import (
    AvailabilityIn,
    AvailabilityOut,
    FreelanceProfileOut,
    GigIn,
    GigOut,
    InvoiceIn,
    InvoiceOut,
    OrderOut,
    ProjectIn,
    ProjectOut,
    ProposalIn,
    ProposalOut,
    ReviewIn,
    ReviewOut,
)
from app.services.audit import log_action
from app.services.community_service import award
from app.services.inbox_service import people, person_ref
from app.services.notify import add_notification

CLIENT_ROLES = frozenset({Role.CLIENT, Role.COMPANY, Role.ADMIN})
WORKER_ROLES = frozenset({Role.STUDENT, Role.PROFESSIONAL, Role.FREELANCER})
PUBLIC_PROJECT = ("open", "in_progress", "completed")


def _is_reviewer(user: User | None) -> bool:
    return bool(user and user.can(AdminPermission.OPPORTUNITIES))


def _is_mod(user: User | None) -> bool:
    return bool(user and user.can(AdminPermission.COMMUNITY))


async def freelance_connected(
    session: AsyncSession, a: uuid.UUID, b: uuid.UUID
) -> bool:
    """Two people may message each other after a proposal or a gig order between them."""
    prop = (
        await session.execute(
            select(Proposal.id)
            .join(ClientProject, ClientProject.id == Proposal.project_id)
            .where(
                or_(
                    (Proposal.freelancer_id == a) & (ClientProject.client_id == b),
                    (Proposal.freelancer_id == b) & (ClientProject.client_id == a),
                )
            )
            .limit(1)
        )
    ).first()
    if prop:
        return True
    order = (
        await session.execute(
            select(GigOrder.id)
            .where(
                or_(
                    (GigOrder.client_id == a) & (GigOrder.freelancer_id == b),
                    (GigOrder.client_id == b) & (GigOrder.freelancer_id == a),
                )
            )
            .limit(1)
        )
    ).first()
    return order is not None


async def rating_of(
    session: AsyncSession, ids: set[uuid.UUID]
) -> dict[uuid.UUID, tuple[float, int]]:
    if not ids:
        return {}
    rows = (
        await session.execute(
            select(
                FreelanceReview.subject_id,
                func.avg(FreelanceReview.rating),
                func.count(),
            )
            .where(FreelanceReview.subject_id.in_(ids))
            .group_by(FreelanceReview.subject_id)
        )
    ).all()
    return {r[0]: (round(float(r[1]), 1), int(r[2])) for r in rows}


class FreelanceService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # ------------------------------------------------------------ projects (#95)
    async def _project(self, project_id: uuid.UUID) -> ClientProject:
        p = await self.session.get(ClientProject, project_id)
        if p is None:
            raise NotFound("Project not found.")
        return p

    async def _project_out(
        self,
        p: ClientProject,
        viewer: User | None,
        users: dict[uuid.UUID, User] | None = None,
    ) -> ProjectOut:
        hired_prop = (
            await self.session.get(Proposal, p.hired_proposal_id)
            if p.hired_proposal_id
            else None
        )
        ids = {p.client_id} | ({hired_prop.freelancer_id} if hired_prop else set())
        users = (
            users if users and ids <= users.keys() else await people(self.session, ids)
        )
        count = int(
            (
                await self.session.execute(
                    select(func.count()).where(
                        Proposal.project_id == p.id, Proposal.status != "withdrawn"
                    )
                )
            ).scalar_one()
        )
        mine = None
        reviewed = False
        if viewer:
            prop = (
                await self.session.execute(
                    select(Proposal).where(
                        Proposal.project_id == p.id, Proposal.freelancer_id == viewer.id
                    )
                )
            ).scalar_one_or_none()
            if prop:
                mine = await self._proposal_out(prop, p, {viewer.id: viewer})
            reviewed = (
                await self.session.execute(
                    select(FreelanceReview.id).where(
                        FreelanceReview.project_id == p.id,
                        FreelanceReview.author_id == viewer.id,
                    )
                )
            ).first() is not None
        is_owner = bool(viewer and viewer.id == p.client_id)
        return ProjectOut(
            id=p.id,
            title=p.title,
            description=p.description,
            field=p.field,
            skills=p.skills,
            budget_min=p.budget_min,
            budget_max=p.budget_max,
            deadline=p.deadline,
            remote=p.remote,
            city=p.city,
            status=p.status,
            reject_reason=p.reject_reason if is_owner else None,
            created_at=p.created_at,
            client=person_ref(users[p.client_id]),
            proposals=count,
            is_owner=is_owner,
            my_proposal=mine,
            hired=person_ref(users[hired_prop.freelancer_id])
            if hired_prop and hired_prop.freelancer_id in users
            else None,
            reviewed_by_me=reviewed,
        )

    async def browse_projects(
        self,
        viewer: User | None,
        q: str | None,
        field: str | None,
        mine: bool,
        status: str | None,
    ) -> list[ProjectOut]:
        stmt = select(ClientProject)
        if mine:
            if viewer is None:
                raise Forbidden("Please log in.")
            stmt = stmt.where(ClientProject.client_id == viewer.id)
        elif status == "pending" and _is_reviewer(viewer):
            stmt = stmt.where(ClientProject.status == "pending")
        else:
            stmt = stmt.where(
                ClientProject.status == (status if status in PUBLIC_PROJECT else "open")
            )
        if field:
            stmt = stmt.where(ClientProject.field == field)
        if q:
            like = f"%{q.strip()[:80]}%"
            stmt = stmt.where(
                or_(
                    ClientProject.title.ilike(like),
                    ClientProject.description.ilike(like),
                    func.array_to_string(ClientProject.skills, " ").ilike(like),
                )
            )
        rows = (
            (
                await self.session.execute(
                    stmt.order_by(ClientProject.created_at.desc()).limit(100)
                )
            )
            .scalars()
            .all()
        )
        users = await people(self.session, {r.client_id for r in rows})
        return [await self._project_out(r, viewer, users) for r in rows]

    async def get_project(
        self, project_id: uuid.UUID, viewer: User | None
    ) -> ProjectOut:
        p = await self._project(project_id)
        if p.status not in PUBLIC_PROJECT and not (
            viewer and (viewer.id == p.client_id or _is_reviewer(viewer))
        ):
            raise NotFound("Project not found.")
        return await self._project_out(p, viewer)

    async def create_project(self, user: User, data: ProjectIn) -> ProjectOut:
        if user.role not in CLIENT_ROLES:
            raise Forbidden(
                "Projects are posted by clients and companies. Freelancers can offer services as gigs."
            )
        p = ClientProject(
            client_id=user.id,
            **data.model_dump(),
            status="open" if user.role == Role.ADMIN else "pending",
        )
        self.session.add(p)
        await self.session.commit()
        return await self._project_out(p, user)

    async def update_project(
        self, user: User, project_id: uuid.UUID, data: ProjectIn
    ) -> ProjectOut:
        p = await self._project(project_id)
        if p.client_id != user.id:
            raise Forbidden("Only the client who posted it can edit it.")
        if p.status not in ("pending", "open", "rejected"):
            raise BadRequest("This project can no longer be edited.")
        for k, v in data.model_dump().items():
            setattr(p, k, v)
        if user.role != Role.ADMIN:
            p.status, p.reject_reason = "pending", None  # every edit is checked again
        await self.session.commit()
        return await self._project_out(p, user)

    async def set_project_status(
        self, user: User, project_id: uuid.UUID, action: str
    ) -> ProjectOut:
        p = await self._project(project_id)
        if p.client_id != user.id:
            raise Forbidden("Only the client who posted it can do this.")
        if action == "close" and p.status in ("pending", "open", "rejected"):
            p.status = "closed"
        elif action == "cancel" and p.status == "in_progress":
            p.status = "cancelled"
        elif action == "complete" and p.status == "in_progress":
            p.status, p.completed_at = "completed", utcnow()
            prop = (
                await self.session.get(Proposal, p.hired_proposal_id)
                if p.hired_proposal_id
                else None
            )
            if prop:
                await award(self.session, prop.freelancer_id, "project_completed", p.id)
                add_notification(
                    self.session,
                    prop.freelancer_id,
                    "project_completed",
                    "Project marked complete",
                    f"{p.title}: please leave a review for the client.",
                    f"/freelance/projects/{p.id}",
                )
        elif action == "reopen" and p.status == "closed":
            p.status = "pending"
        else:
            raise BadRequest("This action is not possible now.")
        await self.session.commit()
        return await self._project_out(p, user)

    async def review_project(
        self, admin: User, project_id: uuid.UUID, approve: bool, reason: str | None
    ) -> ProjectOut:
        p = await self._project(project_id)
        if p.status != "pending":
            raise BadRequest("This project is not waiting for review.")
        if not approve and not reason:
            raise BadRequest("Please give a reason so the client can fix it.")
        p.status, p.reject_reason = ("open", None) if approve else ("rejected", reason)
        log_action(
            self.session,
            admin,
            "project_approved" if approve else "project_rejected",
            "client_project",
            p.id,
            p.title,
        )
        add_notification(
            self.session,
            p.client_id,
            "project_review",
            "Your project is live" if approve else "Your project needs changes",
            p.title if approve else f"{p.title}: {reason}",
            f"/freelance/projects/{p.id}",
        )
        await self.session.commit()
        return await self._project_out(p, admin)

    # ------------------------------------------------------------ proposals (#96)
    async def _proposal_out(
        self,
        r: Proposal,
        p: ClientProject | None,
        users: dict[uuid.UUID, User],
        ratings: dict[uuid.UUID, tuple[float, int]] | None = None,
    ) -> ProposalOut:
        rt = (ratings or {}).get(r.freelancer_id)
        return ProposalOut(
            id=r.id,
            project_id=r.project_id,
            project_title=p.title if p else None,
            project_status=p.status if p else None,
            freelancer=person_ref(users[r.freelancer_id]),
            price=r.price,
            days=r.days,
            message=r.message,
            status=r.status,
            created_at=r.created_at,
            rating=rt[0] if rt else None,
            reviews=rt[1] if rt else 0,
        )

    async def propose(
        self, user: User, project_id: uuid.UUID, data: ProposalIn
    ) -> ProposalOut:
        if user.role not in WORKER_ROLES:
            raise Forbidden(
                "Proposals are sent by students, professionals and freelancers."
            )
        p = await self._project(project_id)
        if p.status != "open":
            raise BadRequest("This project is not taking proposals.")
        if p.client_id == user.id:
            raise BadRequest("You cannot send a proposal to your own project.")
        r = Proposal(project_id=p.id, freelancer_id=user.id, **data.model_dump())
        self.session.add(r)
        try:
            await self.session.flush()
        except IntegrityError as e:
            await self.session.rollback()
            raise Conflict(
                "You already sent a proposal. You can edit it instead."
            ) from e
        add_notification(
            self.session,
            p.client_id,
            "proposal",
            "New proposal",
            f"{user.full_name} sent a proposal for {p.title}.",
            f"/freelance/projects/{p.id}",
        )
        await self.session.commit()
        return await self._proposal_out(r, p, {user.id: user})

    async def edit_proposal(
        self, user: User, proposal_id: uuid.UUID, data: ProposalIn
    ) -> ProposalOut:
        r = await self.session.get(Proposal, proposal_id)
        if r is None or r.freelancer_id != user.id:
            raise NotFound("Proposal not found.")
        if r.status not in ("sent", "shortlisted"):
            raise BadRequest("This proposal can no longer be changed.")
        for k, v in data.model_dump().items():
            setattr(r, k, v)
        await self.session.commit()
        return await self._proposal_out(
            r, await self.session.get(ClientProject, r.project_id), {user.id: user}
        )

    async def withdraw(self, user: User, proposal_id: uuid.UUID) -> ProposalOut:
        r = await self.session.get(Proposal, proposal_id)
        if r is None or r.freelancer_id != user.id:
            raise NotFound("Proposal not found.")
        if r.status not in ("sent", "shortlisted"):
            raise BadRequest("This proposal can no longer be withdrawn.")
        r.status = "withdrawn"
        await self.session.commit()
        return await self._proposal_out(
            r, await self.session.get(ClientProject, r.project_id), {user.id: user}
        )

    async def project_proposals(
        self, user: User, project_id: uuid.UUID
    ) -> list[ProposalOut]:
        p = await self._project(project_id)
        if p.client_id != user.id and not _is_reviewer(user):
            raise Forbidden("Only the client sees the proposals.")
        rows = (
            (
                await self.session.execute(
                    select(Proposal)
                    .where(Proposal.project_id == p.id, Proposal.status != "withdrawn")
                    .order_by(Proposal.created_at)
                )
            )
            .scalars()
            .all()
        )
        ids = {r.freelancer_id for r in rows}
        users, ratings = (
            await people(self.session, ids),
            await rating_of(self.session, ids),
        )
        return [await self._proposal_out(r, p, users, ratings) for r in rows]

    async def decide(
        self, user: User, proposal_id: uuid.UUID, action: str
    ) -> ProposalOut:
        r = await self.session.get(Proposal, proposal_id)
        if r is None:
            raise NotFound("Proposal not found.")
        p = await self._project(r.project_id)
        if p.client_id != user.id:
            raise Forbidden("Only the client can decide.")
        if r.status not in ("sent", "shortlisted") or p.status != "open":
            raise BadRequest("This proposal can no longer be changed.")
        if action == "shortlist":
            r.status = "shortlisted"
        elif action == "decline":
            r.status = "declined"
            add_notification(
                self.session,
                r.freelancer_id,
                "proposal",
                "Proposal not selected",
                p.title,
                f"/freelance/projects/{p.id}",
            )
        else:
            r.status = "accepted"
            p.status, p.hired_proposal_id = "in_progress", r.id
            await self.session.execute(
                update(Proposal)
                .where(
                    Proposal.project_id == p.id,
                    Proposal.id != r.id,
                    Proposal.status.in_(("sent", "shortlisted")),
                )
                .values(status="declined")
            )
            add_notification(
                self.session,
                r.freelancer_id,
                "proposal",
                "You got the project!",
                f"{user.full_name} accepted your proposal for {p.title}. Message them to start.",
                "/dashboard/messages",
            )
        await self.session.commit()
        return await self._proposal_out(
            r, p, await people(self.session, {r.freelancer_id})
        )

    async def my_proposals(self, user: User) -> list[ProposalOut]:
        rows = (
            await self.session.execute(
                select(Proposal, ClientProject)
                .join(ClientProject, ClientProject.id == Proposal.project_id)
                .where(Proposal.freelancer_id == user.id)
                .order_by(Proposal.created_at.desc())
            )
        ).all()
        return [await self._proposal_out(r, p, {user.id: user}) for r, p in rows]

    # ------------------------------------------------------------ gigs (#97)
    async def _gig_out(
        self,
        g: Gig,
        viewer: User | None,
        users: dict[uuid.UUID, User],
        ratings: dict[uuid.UUID, tuple[float, int]],
        avail: dict[uuid.UUID, str] | None = None,
    ) -> GigOut:
        done = int(
            (
                await self.session.execute(
                    select(func.count()).where(
                        GigOrder.gig_id == g.id, GigOrder.status == "completed"
                    )
                )
            ).scalar_one()
        )
        rt = ratings.get(g.freelancer_id)
        return GigOut(
            id=g.id,
            title=g.title,
            description=g.description,
            field=g.field,
            tags=g.tags,
            price=g.price,
            delivery_days=g.delivery_days,
            includes=g.includes,
            image_ids=g.image_ids,
            status=g.status,
            created_at=g.created_at,
            freelancer=person_ref(users[g.freelancer_id]),
            rating=rt[0] if rt else None,
            reviews=rt[1] if rt else 0,
            orders_done=done,
            availability=(avail or {}).get(g.freelancer_id),
            is_owner=bool(viewer and viewer.id == g.freelancer_id),
        )

    async def _gigs_out(self, rows: list[Gig], viewer: User | None) -> list[GigOut]:
        ids = {g.freelancer_id for g in rows}
        users, ratings = (
            await people(self.session, ids),
            await rating_of(self.session, ids),
        )
        avail = (
            {
                a.user_id: a.status
                for a in (
                    await self.session.execute(
                        select(Availability).where(Availability.user_id.in_(ids))
                    )
                ).scalars()
            }
            if ids
            else {}
        )
        return [await self._gig_out(g, viewer, users, ratings, avail) for g in rows]

    async def browse_gigs(
        self,
        viewer: User | None,
        q: str | None,
        field: str | None,
        max_price: int | None,
        freelancer_id: uuid.UUID | None,
    ) -> list[GigOut]:
        stmt = select(Gig).where(Gig.status == "active")
        if field:
            stmt = stmt.where(Gig.field == field)
        if max_price:
            stmt = stmt.where(Gig.price <= max_price)
        if freelancer_id:
            stmt = stmt.where(Gig.freelancer_id == freelancer_id)
        if q:
            like = f"%{q.strip()[:80]}%"
            stmt = stmt.where(
                or_(
                    Gig.title.ilike(like),
                    Gig.description.ilike(like),
                    func.array_to_string(Gig.tags, " ").ilike(like),
                )
            )
        rows = list(
            (
                await self.session.execute(
                    stmt.order_by(Gig.created_at.desc()).limit(100)
                )
            )
            .scalars()
            .all()
        )
        return await self._gigs_out(rows, viewer)

    async def my_gigs(self, user: User) -> list[GigOut]:
        rows = list(
            (
                await self.session.execute(
                    select(Gig)
                    .where(Gig.freelancer_id == user.id)
                    .order_by(Gig.created_at.desc())
                )
            )
            .scalars()
            .all()
        )
        return await self._gigs_out(rows, user)

    async def get_gig(self, gig_id: uuid.UUID, viewer: User | None) -> GigOut:
        g = await self.session.get(Gig, gig_id)
        if g is None or (
            g.status != "active"
            and not (viewer and (viewer.id == g.freelancer_id or _is_mod(viewer)))
        ):
            raise NotFound("Service not found.")
        return (await self._gigs_out([g], viewer))[0]

    async def _check_images(self, user: User, ids: list[uuid.UUID]) -> None:
        for fid in ids:
            row = await self.session.get(Upload, fid)
            if row is None or row.owner_id != user.id or row.kind != "showcase":
                raise BadRequest("Upload the pictures first, then save.")

    async def save_gig(
        self, user: User, data: GigIn, gig_id: uuid.UUID | None = None
    ) -> GigOut:
        if user.role not in WORKER_ROLES:
            raise Forbidden(
                "Services are offered by students, professionals and freelancers."
            )
        await self._check_images(user, data.image_ids)
        if gig_id:
            g = await self.session.get(Gig, gig_id)
            if g is None or g.freelancer_id != user.id:
                raise NotFound("Service not found.")
            if g.status == "hidden":
                raise Forbidden("This service was hidden by the team. Contact us.")
            for k, v in data.model_dump().items():
                setattr(g, k, v)
        else:
            count = int(
                (
                    await self.session.execute(
                        select(func.count()).where(
                            Gig.freelancer_id == user.id, Gig.status != "hidden"
                        )
                    )
                ).scalar_one()
            )
            if count >= 10:
                raise BadRequest("You can have up to 10 services.")
            g = Gig(freelancer_id=user.id, **data.model_dump())
            self.session.add(g)
        await self.session.commit()
        return (await self._gigs_out([g], user))[0]

    async def hide_gig(self, admin: User, gig_id: uuid.UUID, hide: bool) -> GigOut:
        g = await self.session.get(Gig, gig_id)
        if g is None:
            raise NotFound("Service not found.")
        g.status = "hidden" if hide else "paused"
        log_action(
            self.session,
            admin,
            "gig_hidden" if hide else "gig_unhidden",
            "gig",
            g.id,
            g.title,
        )
        await self.session.commit()
        return (await self._gigs_out([g], admin))[0]

    # ------------------------------------------------------------ gig orders
    async def _order_out(
        self,
        o: GigOrder,
        viewer: User,
        users: dict[uuid.UUID, User],
        titles: dict[uuid.UUID, str],
    ) -> OrderOut:
        reviewed = (
            await self.session.execute(
                select(FreelanceReview.id).where(
                    FreelanceReview.order_id == o.id,
                    FreelanceReview.author_id == viewer.id,
                )
            )
        ).first() is not None
        return OrderOut(
            id=o.id,
            gig_id=o.gig_id,
            gig_title=titles.get(o.gig_id, "Service"),
            client=person_ref(users[o.client_id]),
            freelancer=person_ref(users[o.freelancer_id]),
            message=o.message,
            price=o.price,
            status=o.status,
            created_at=o.created_at,
            completed_at=o.completed_at,
            i_am="client" if viewer.id == o.client_id else "freelancer",
            reviewed_by_me=reviewed,
        )

    async def order(self, user: User, gig_id: uuid.UUID, message: str) -> OrderOut:
        g = await self.session.get(Gig, gig_id)
        if g is None or g.status != "active":
            raise NotFound("Service not found.")
        if g.freelancer_id == user.id:
            raise BadRequest("This is your own service.")
        open_ = (
            await self.session.execute(
                select(GigOrder.id).where(
                    GigOrder.gig_id == g.id,
                    GigOrder.client_id == user.id,
                    GigOrder.status.in_(("requested", "accepted")),
                )
            )
        ).first()
        if open_:
            raise Conflict("You already have an open request for this service.")
        o = GigOrder(
            gig_id=g.id,
            client_id=user.id,
            freelancer_id=g.freelancer_id,
            message=message,
            price=g.price,
        )
        self.session.add(o)
        add_notification(
            self.session,
            g.freelancer_id,
            "gig_order",
            "New service request",
            f"{user.full_name} wants: {g.title}",
            "/dashboard/freelance?tab=orders",
        )
        await self.session.commit()
        return await self._order_out(
            o,
            user,
            await people(self.session, {o.client_id, o.freelancer_id}),
            {g.id: g.title},
        )

    async def my_orders(self, user: User) -> list[OrderOut]:
        rows = list(
            (
                await self.session.execute(
                    select(GigOrder)
                    .where(
                        or_(
                            GigOrder.client_id == user.id,
                            GigOrder.freelancer_id == user.id,
                        )
                    )
                    .order_by(GigOrder.created_at.desc())
                    .limit(200)
                )
            )
            .scalars()
            .all()
        )
        users = await people(
            self.session, {o.client_id for o in rows} | {o.freelancer_id for o in rows}
        )
        titles = (
            dict(
                (
                    await self.session.execute(
                        select(Gig.id, Gig.title).where(
                            Gig.id.in_({o.gig_id for o in rows})
                        )
                    )
                ).all()
            )
            if rows
            else {}
        )
        return [await self._order_out(o, user, users, titles) for o in rows]

    async def order_action(
        self, user: User, order_id: uuid.UUID, action: str
    ) -> OrderOut:
        o = await self.session.get(GigOrder, order_id)
        if o is None or user.id not in (o.client_id, o.freelancer_id):
            raise NotFound("Request not found.")
        is_freelancer = user.id == o.freelancer_id
        if (
            action in ("accept", "decline")
            and is_freelancer
            and o.status == "requested"
        ):
            o.status = "accepted" if action == "accept" else "declined"
            other = o.client_id
        elif action == "complete" and not is_freelancer and o.status == "accepted":
            o.status, o.completed_at = "completed", utcnow()
            await award(self.session, o.freelancer_id, "project_completed", o.id)
            other = o.freelancer_id
        elif action == "cancel" and o.status in ("requested", "accepted"):
            o.status = "cancelled"
            other = o.freelancer_id if not is_freelancer else o.client_id
        else:
            raise BadRequest("This action is not possible now.")
        g = await self.session.get(Gig, o.gig_id)
        title = g.title if g else "Service"
        add_notification(
            self.session,
            other,
            "gig_order",
            f"Service request {o.status}",
            title,
            "/dashboard/freelance?tab=orders",
        )
        await self.session.commit()
        return await self._order_out(
            o,
            user,
            await people(self.session, {o.client_id, o.freelancer_id}),
            {o.gig_id: title},
        )

    # ------------------------------------------------------------ reviews (#98)
    async def review(self, user: User, data: ReviewIn) -> ReviewOut:
        if data.project_id:
            p = await self._project(data.project_id)
            prop = (
                await self.session.get(Proposal, p.hired_proposal_id)
                if p.hired_proposal_id
                else None
            )
            if p.status != "completed" or prop is None:
                raise BadRequest("You can review after the project is completed.")
            parties = {p.client_id: prop.freelancer_id, prop.freelancer_id: p.client_id}
            about = p.title
        else:
            assert data.order_id is not None
            o = await self.session.get(GigOrder, data.order_id)
            if o is None or o.status != "completed":
                raise BadRequest("You can review after the work is completed.")
            parties = {o.client_id: o.freelancer_id, o.freelancer_id: o.client_id}
            g = await self.session.get(Gig, o.gig_id)
            about = g.title if g else "Service"
        if user.id not in parties:
            raise Forbidden("Only the client and the freelancer can review this work.")
        r = FreelanceReview(
            project_id=data.project_id,
            order_id=data.order_id,
            author_id=user.id,
            subject_id=parties[user.id],
            rating=data.rating,
            text=data.text,
        )
        self.session.add(r)
        try:
            await self.session.flush()
        except IntegrityError as e:
            await self.session.rollback()
            raise Conflict("You already left a review for this work.") from e
        add_notification(
            self.session,
            r.subject_id,
            "freelance_review",
            "You got a new review",
            f"{data.rating}★ for {about}",
            None,
        )
        await self.session.commit()
        return ReviewOut(
            id=r.id,
            author=person_ref(user),
            rating=r.rating,
            text=r.text,
            created_at=r.created_at,
            about=about,
        )

    async def reviews_for(self, user_id: uuid.UUID, limit: int = 30) -> list[ReviewOut]:
        rows = list(
            (
                await self.session.execute(
                    select(FreelanceReview)
                    .where(FreelanceReview.subject_id == user_id)
                    .order_by(FreelanceReview.created_at.desc())
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        users = await people(self.session, {r.author_id for r in rows})
        proj = (
            dict(
                (
                    await self.session.execute(
                        select(ClientProject.id, ClientProject.title).where(
                            ClientProject.id.in_(
                                {r.project_id for r in rows if r.project_id}
                            )
                        )
                    )
                ).all()
            )
            if rows
            else {}
        )
        orders = (
            {
                o.id: o.gig_id
                for o in (
                    await self.session.execute(
                        select(GigOrder).where(
                            GigOrder.id.in_({r.order_id for r in rows if r.order_id})
                        )
                    )
                ).scalars()
            }
            if rows
            else {}
        )
        gigs = (
            dict(
                (
                    await self.session.execute(
                        select(Gig.id, Gig.title).where(
                            Gig.id.in_(set(orders.values()))
                        )
                    )
                ).all()
            )
            if orders
            else {}
        )
        out = []
        for r in rows:
            if r.author_id not in users:
                continue
            about = (
                proj.get(r.project_id, "")
                if r.project_id
                else gigs.get(orders.get(r.order_id), "")
                if r.order_id
                else ""
            )  # type: ignore[arg-type]
            out.append(
                ReviewOut(
                    id=r.id,
                    author=person_ref(users[r.author_id]),
                    rating=r.rating,
                    text=r.text,
                    created_at=r.created_at,
                    about=about or "Freelance work",
                )
            )
        return out

    # ------------------------------------------------------------ availability (#99)
    @staticmethod
    def _avail_out(a: Availability) -> AvailabilityOut:
        today = today_local().isoformat()
        busy = [
            b for b in a.busy if str(b.get("end", "")) >= today
        ]  # past dates drop off
        return AvailabilityOut(
            status=a.status,
            hours_per_week=a.hours_per_week,
            note=a.note,
            busy=busy,
            updated_at=a.updated_at,
        )

    async def availability(self, user_id: uuid.UUID) -> AvailabilityOut | None:
        a = await self.session.get(Availability, user_id)
        return self._avail_out(a) if a else None

    async def set_availability(
        self, user: User, data: AvailabilityIn
    ) -> AvailabilityOut:
        if user.role not in WORKER_ROLES:
            raise Forbidden("Availability is for members who take work.")
        a = await self.session.get(Availability, user.id)
        busy: list[dict[str, Any]] = [
            {"start": b.start.isoformat(), "end": b.end.isoformat(), "note": b.note}
            for b in sorted(data.busy, key=lambda b: b.start)
        ]
        if a is None:
            a = Availability(
                user_id=user.id,
                status=data.status,
                hours_per_week=data.hours_per_week,
                note=data.note,
                busy=busy,
            )
            self.session.add(a)
        else:
            a.status, a.hours_per_week, a.note, a.busy = (
                data.status,
                data.hours_per_week,
                data.note,
                busy,
            )
        await self.session.commit()
        await self.session.refresh(a)
        return self._avail_out(a)

    async def profile(
        self, user_id: uuid.UUID, viewer: User | None
    ) -> FreelanceProfileOut:
        ratings = await rating_of(self.session, {user_id})
        rt = ratings.get(user_id)
        done = int(
            (
                await self.session.execute(
                    select(func.count())
                    .select_from(ClientProject)
                    .join(Proposal, Proposal.id == ClientProject.hired_proposal_id)
                    .where(
                        Proposal.freelancer_id == user_id,
                        ClientProject.status == "completed",
                    )
                )
            ).scalar_one()
        )
        done += int(
            (
                await self.session.execute(
                    select(func.count()).where(
                        GigOrder.freelancer_id == user_id,
                        GigOrder.status == "completed",
                    )
                )
            ).scalar_one()
        )
        return FreelanceProfileOut(
            rating=rt[0] if rt else None,
            reviews=rt[1] if rt else 0,
            projects_done=done,
            availability=await self.availability(user_id),
            gigs=await self.browse_gigs(viewer, None, None, None, user_id),
            recent_reviews=await self.reviews_for(user_id, 5),
        )

    # ------------------------------------------------------------ invoices (#100)
    @staticmethod
    def _invoice_out(i: Invoice, user: User) -> InvoiceOut:
        subtotal = round(sum(float(it["qty"]) * float(it["rate"]) for it in i.items), 2)
        base = max(subtotal - i.discount, 0)
        tax = round(base * i.tax_percent / 100, 2)
        return InvoiceOut(
            id=i.id,
            number=i.number,
            client_name=i.client_name,
            client_contact=i.client_contact,
            currency=i.currency,
            items=i.items,
            discount=i.discount,
            tax_percent=i.tax_percent,
            issue_date=i.issue_date,
            due_date=i.due_date,
            notes=i.notes,
            payment_details=i.payment_details,
            status=i.status,
            project_id=i.project_id,
            subtotal=subtotal,
            tax=tax,
            total=round(base + tax, 2),
            freelancer_name=user.full_name,
            freelancer_email=user.email,
            created_at=i.created_at,
        )

    async def invoices(self, user: User) -> list[InvoiceOut]:
        rows = (
            (
                await self.session.execute(
                    select(Invoice)
                    .where(Invoice.freelancer_id == user.id)
                    .order_by(Invoice.issue_date.desc(), Invoice.created_at.desc())
                )
            )
            .scalars()
            .all()
        )
        return [self._invoice_out(i, user) for i in rows]

    async def invoice(self, user: User, invoice_id: uuid.UUID) -> InvoiceOut:
        i = await self.session.get(Invoice, invoice_id)
        if i is None or i.freelancer_id != user.id:
            raise NotFound("Invoice not found.")
        return self._invoice_out(i, user)

    async def save_invoice(
        self, user: User, data: InvoiceIn, invoice_id: uuid.UUID | None = None
    ) -> InvoiceOut:
        if user.role not in WORKER_ROLES:
            raise Forbidden("Invoices are for members who take work.")
        if data.project_id:
            p = await self.session.get(ClientProject, data.project_id)
            prop = (
                await self.session.get(Proposal, p.hired_proposal_id)
                if p and p.hired_proposal_id
                else None
            )
            if prop is None or prop.freelancer_id != user.id:
                raise BadRequest("You can only link a project you were hired for.")
        values = data.model_dump()
        values["items"] = [it.model_dump() for it in data.items]
        if not values.get("number"):
            year = data.issue_date.year
            n = (
                int(
                    (
                        await self.session.execute(
                            select(func.count()).where(Invoice.freelancer_id == user.id)
                        )
                    ).scalar_one()
                )
                + 1
            )
            values["number"] = f"INV-{year}-{n:04d}"
        if invoice_id:
            i = await self.session.get(Invoice, invoice_id)
            if i is None or i.freelancer_id != user.id:
                raise NotFound("Invoice not found.")
            for k, v in values.items():
                setattr(i, k, v)
        else:
            i = Invoice(freelancer_id=user.id, **values)
            self.session.add(i)
        try:
            await self.session.commit()
        except IntegrityError as e:
            await self.session.rollback()
            raise Conflict("You already have an invoice with this number.") from e
        return self._invoice_out(i, user)

    async def delete_invoice(self, user: User, invoice_id: uuid.UUID) -> None:
        i = await self.session.get(Invoice, invoice_id)
        if i is None or i.freelancer_id != user.id:
            raise NotFound("Invoice not found.")
        await self.session.delete(i)
        await self.session.commit()

    # ------------------------------------------------------------ export (#51)
    async def export(self, user: User) -> dict[str, Any]:
        projects = (
            (
                await self.session.execute(
                    select(ClientProject).where(ClientProject.client_id == user.id)
                )
            )
            .scalars()
            .all()
        )
        proposals = (
            (
                await self.session.execute(
                    select(Proposal).where(Proposal.freelancer_id == user.id)
                )
            )
            .scalars()
            .all()
        )
        gigs = (
            (
                await self.session.execute(
                    select(Gig).where(Gig.freelancer_id == user.id)
                )
            )
            .scalars()
            .all()
        )
        written = (
            (
                await self.session.execute(
                    select(FreelanceReview).where(FreelanceReview.author_id == user.id)
                )
            )
            .scalars()
            .all()
        )
        avail = await self.availability(user.id)
        return {
            "client_projects": [
                {
                    "title": p.title,
                    "status": p.status,
                    "budget": [p.budget_min, p.budget_max],
                    "created_at": p.created_at.isoformat(),
                }
                for p in projects
            ],
            "proposals": [
                {
                    "project_id": str(r.project_id),
                    "price": r.price,
                    "days": r.days,
                    "status": r.status,
                    "message": r.message,
                }
                for r in proposals
            ],
            "gigs": [
                {"title": g.title, "price": g.price, "status": g.status} for g in gigs
            ],
            "reviews_written": [
                {
                    "rating": r.rating,
                    "text": r.text,
                    "created_at": r.created_at.isoformat(),
                }
                for r in written
            ],
            "availability": avail.model_dump(mode="json") if avail else None,
            "invoices": [i.model_dump(mode="json") for i in await self.invoices(user)],
        }
