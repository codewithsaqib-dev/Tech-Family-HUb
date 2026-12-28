"""Community: posts engine (Q&A, forums, showcase, team-up, reviews, stories, feedback), groups,
polls, points & leaderboard, invites, campus ambassadors and mentorship."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import and_, delete, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import LOCAL_TZ, utcnow
from app.core.errors import BadRequest, Conflict, Forbidden, NotFound
from app.models import (
    Ambassador,
    AmbassadorTask,
    AmbassadorTaskDone,
    Comment,
    CompanyProfile,
    ContentReport,
    Group,
    GroupMember,
    Mentor,
    MentorshipRequest,
    PointsEntry,
    Poll,
    PollVote,
    Post,
    PostRequest,
    Profile,
    User,
    Vote,
)
from app.models.enums import AccountStatus, AdminPermission, Role
from app.schemas.community import (
    AmbassadorApplyIn,
    AmbassadorDashboard,
    AmbassadorOut,
    CommentIn,
    CommentOut,
    ContentReportOut,
    GroupIn,
    GroupMemberOut,
    GroupOut,
    InviteOut,
    LeaderboardOut,
    LeaderRow,
    MentorIn,
    MentorOut,
    MentorshipDecideIn,
    MentorshipIn,
    MentorshipOut,
    PollIn,
    PollOut,
    PostDetail,
    PostIn,
    PostOut,
    PostUpdate,
    ReportActionIn,
    ReportIn,
    TaskIn,
    TaskOut,
)
from app.services.audit import log_action
from app.services.inbox_service import people, person_ref
from app.services.notify import add_notification

NEEDS_APPROVAL = {"showcase", "review", "story"}
PRIVATE_KINDS = {"feedback"}
MEMBER_ROLES = {Role.STUDENT, Role.PROFESSIONAL, Role.FREELANCER, Role.CLIENT}
POINTS = {
    "accepted_answer": 15, "upvote": 2, "showcase_approved": 10, "story_approved": 5, "event_attended": 5,
    "mentor_approved": 20, "referral": 10, "ambassador_task": 5, "test_passed": 10,
    "project_completed": 10,
    # Fix List 2: a published interview experience (#23) and every 7 days in a row of useful work (#26).
    "interview_shared": 5, "streak_week": 10,
}
AUTO_HIDE_REPORTS = 3


def is_mod(user: User | None) -> bool:
    return bool(user and user.can(AdminPermission.COMMUNITY))


# ---------------------------------------------------------------- shared helpers
async def award(session: AsyncSession, user_id: uuid.UUID, reason: str, ref_id: uuid.UUID | None) -> None:
    """#38 adds points once per (member, reason, item). The caller commits."""
    pts = POINTS.get(reason)
    if not pts:
        return
    await session.execute(
        insert(PointsEntry).values(id=uuid.uuid4(), user_id=user_id, points=pts, reason=reason, ref_id=ref_id).on_conflict_do_nothing()
    )


async def resolve_invite(session: AsyncSession, code: str) -> uuid.UUID | None:
    """#45 the invite code is the member's profile link name, or the first 10 characters of their id."""
    code = code.strip().lower()
    if not code:
        return None
    row = (await session.execute(select(Profile.user_id).where(Profile.username == code))).first()
    if row:
        return row[0]
    if len(code) >= 8 and all(c in "0123456789abcdef-" for c in code):
        row = (await session.execute(select(User.id).where(func.cast(User.id, type_=_TEXT).like(f"{code}%")).limit(2))).all()
        if len(row) == 1:
            return row[0][0]
    return None


async def members_connected(session: AsyncSession, a: uuid.UUID, b: uuid.UUID) -> bool:
    """Members may message each other after an accepted team-up request, an accepted mentorship
    session, or when both are in the same group (#42)."""
    teamup = (await session.execute(
        select(PostRequest.id).join(Post, Post.id == PostRequest.post_id).where(
            PostRequest.status == "accepted",
            or_(and_(Post.author_id == a, PostRequest.user_id == b), and_(Post.author_id == b, PostRequest.user_id == a)),
        ).limit(1)
    )).first()
    if teamup:
        return True
    mentoring = (await session.execute(
        select(MentorshipRequest.id).where(
            MentorshipRequest.status.in_(("accepted", "done")),
            or_(and_(MentorshipRequest.mentor_id == a, MentorshipRequest.student_id == b),
                and_(MentorshipRequest.mentor_id == b, MentorshipRequest.student_id == a)),
        ).limit(1)
    )).first()
    if mentoring:
        return True
    g1 = select(GroupMember.group_id).where(GroupMember.user_id == a, GroupMember.status == "active")
    same = (await session.execute(
        select(GroupMember.group_id).where(GroupMember.user_id == b, GroupMember.status == "active", GroupMember.group_id.in_(g1)).limit(1)
    )).first()
    if same:
        return True
    try:
        from app.services.freelance_service import freelance_connected
    except ImportError:
        return False
    return await freelance_connected(session, a, b)


async def community_badges(session: AsyncSession, user_id: uuid.UUID) -> list[str]:
    out: list[str] = []
    amb = await session.get(Ambassador, user_id)
    if amb and amb.status == "active":
        out.append(f"Campus Ambassador, {amb.university}")
    mentor = await session.get(Mentor, user_id)
    if mentor and mentor.status == "approved":
        out.append("Mentor")
    return out


async def review_summary(session: AsyncSession, company_id: uuid.UUID) -> dict[str, Any]:
    rating = Post.extra["rating"].astext.cast(_INT)
    row = (await session.execute(
        select(func.count(), func.avg(rating)).where(
            Post.kind == "review", Post.status == "published", Post.extra["company_id"].astext == str(company_id)
        )
    )).one()
    return {"count": int(row[0]), "average": float(row[1]) if row[1] is not None else None}


def month_bounds(month: str | None) -> tuple[str, datetime, datetime]:
    now = utcnow().astimezone(LOCAL_TZ)
    if month:
        try:
            y, m = (int(x) for x in month.split("-"))
            start_local = datetime(y, m, 1, tzinfo=LOCAL_TZ)
        except (ValueError, TypeError) as exc:
            raise BadRequest("Month must look like 2026-12.") from exc
    else:
        start_local = datetime(now.year, now.month, 1, tzinfo=LOCAL_TZ)
    nxt = datetime(start_local.year + (start_local.month // 12), start_local.month % 12 + 1, 1, tzinfo=LOCAL_TZ)
    return f"{start_local:%Y-%m}", start_local, nxt


from sqlalchemy import Integer as _INT  # noqa: E402
from sqlalchemy import Text as _TEXT  # noqa: E402


# ---------------------------------------------------------------- posts
class PostService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def _group_access(self, group_id: uuid.UUID, viewer: User | None, write: bool) -> Group:
        g = await self.session.get(Group, group_id)
        if g is None or g.status != "active":
            raise NotFound("Group not found.")
        member = False
        if viewer:
            gm = await self.session.get(GroupMember, (g.id, viewer.id))
            member = gm is not None and gm.status == "active"
        if (write or g.is_private) and not (member or is_mod(viewer)):
            raise Forbidden("Join the group first.")
        return g

    async def _outs(self, posts: list[Post], viewer: User | None) -> list[PostOut]:
        users = await people(self.session, {p.author_id for p in posts})
        voted: set[uuid.UUID] = set()
        if viewer and posts:
            voted = set((await self.session.execute(
                select(Vote.target_id).where(Vote.user_id == viewer.id, Vote.target_kind == "post", Vote.target_id.in_([p.id for p in posts]))
            )).scalars().all())
        company_ids = {uuid.UUID(p.extra["company_id"]) for p in posts if p.extra.get("company_id")}
        names = dict((await self.session.execute(
            select(CompanyProfile.user_id, CompanyProfile.company_name).where(CompanyProfile.user_id.in_(company_ids))
        )).all()) if company_ids else {}
        reqs: dict[uuid.UUID, str] = {}
        if viewer:
            teamups = [p.id for p in posts if p.kind == "teamup"]
            if teamups:
                reqs = dict((await self.session.execute(
                    select(PostRequest.post_id, PostRequest.status).where(PostRequest.user_id == viewer.id, PostRequest.post_id.in_(teamups))
                )).all())
        out = []
        for p in posts:
            u = users.get(p.author_id)
            if u is None:
                continue
            cid = p.extra.get("company_id")
            out.append(PostOut(
                id=p.id, kind=p.kind, title=p.title, body=p.body, field=p.field, tags=p.tags, link_url=p.link_url,
                image_id=p.image_id, group_id=p.group_id, extra=p.extra, status=p.status,
                accepted_comment_id=p.accepted_comment_id, score=p.score, comment_count=p.comment_count,
                created_at=p.created_at, author=person_ref(u), my_vote=p.id in voted,
                company_name=names.get(uuid.UUID(cid)) if cid else None, my_request=reqs.get(p.id),
            ))
        return out

    async def browse(self, viewer: User | None, *, kind: str, q: str | None, field: str | None, tag: str | None,
                   group_id: uuid.UUID | None, company_id: uuid.UUID | None, sort: str, mine: bool, offset: int, limit: int) -> list[PostOut]:
        stmt = select(Post).where(Post.kind == kind)
        if kind in PRIVATE_KINDS:
            if not viewer:
                raise Forbidden("Log in to continue.")
            if not is_mod(viewer):
                stmt = stmt.where(Post.author_id == viewer.id)
        elif mine and viewer:
            stmt = stmt.where(Post.author_id == viewer.id)
        else:
            stmt = stmt.where(Post.status.in_(("published", "closed")))
        if group_id:
            await self._group_access(group_id, viewer, write=False)
            stmt = stmt.where(Post.group_id == group_id)
        elif kind not in PRIVATE_KINDS:
            stmt = stmt.where(Post.group_id.is_(None))
        if q:
            like = f"%{q.strip().lower()[:80]}%"
            stmt = stmt.where(or_(func.lower(Post.title).like(like), func.lower(Post.body).like(like)))
        if field:
            stmt = stmt.where(Post.field == field)
        if tag:
            stmt = stmt.where(Post.tags.any(tag.strip()))
        if company_id:
            stmt = stmt.where(Post.extra["company_id"].astext == str(company_id))
        order = {"top": (Post.score.desc(), Post.created_at.desc()), "unanswered": (Post.comment_count.asc(), Post.created_at.desc())}
        stmt = stmt.order_by(*order.get(sort, (Post.created_at.desc(),))).offset(offset).limit(min(limit, 50))
        return await self._outs(list((await self.session.execute(stmt)).scalars().all()), viewer)

    async def get(self, post_id: uuid.UUID, viewer: User | None) -> PostDetail:
        p = await self.session.get(Post, post_id)
        if p is None:
            raise NotFound("Post not found.")
        owner = viewer is not None and viewer.id == p.author_id
        if p.status in ("pending", "hidden") or p.kind in PRIVATE_KINDS:
            if not (owner or is_mod(viewer)):
                raise NotFound("Post not found.")
        if p.group_id:
            await self._group_access(p.group_id, viewer, write=False)
        base = (await self._outs([p], viewer))[0]
        comments = (await self.session.execute(
            select(Comment).where(Comment.post_id == p.id, Comment.status == "published").order_by(Comment.created_at)
        )).scalars().all()
        users = await people(self.session, {c.author_id for c in comments})
        voted: set[uuid.UUID] = set()
        if viewer and comments:
            voted = set((await self.session.execute(
                select(Vote.target_id).where(Vote.user_id == viewer.id, Vote.target_kind == "comment", Vote.target_id.in_([c.id for c in comments]))
            )).scalars().all())
        couts = [CommentOut(id=c.id, body=c.body, score=c.score, created_at=c.created_at, author=person_ref(users[c.author_id]),
                            my_vote=c.id in voted, accepted=c.id == p.accepted_comment_id)
                 for c in comments if c.author_id in users]
        if p.kind == "question":
            couts.sort(key=lambda c: (not c.accepted, -c.score, c.created_at))
        requests: list[dict[str, Any]] = []
        if p.kind == "teamup" and owner:
            rows = (await self.session.execute(select(PostRequest).where(PostRequest.post_id == p.id).order_by(PostRequest.created_at))).scalars().all()
            ru = await people(self.session, {r.user_id for r in rows})
            requests = [{"id": str(r.id), "person": person_ref(ru[r.user_id]).model_dump(mode="json"), "message": r.message, "status": r.status}
                        for r in rows if r.user_id in ru]
        return PostDetail(**base.model_dump(), comments=couts, requests=requests)

    async def create(self, user: User, data: PostIn) -> PostOut:
        if user.role == Role.COMPANY and data.kind in ("review", "showcase", "story", "teamup"):
            raise Forbidden("Company accounts can't post this.")
        extra: dict[str, Any] = {}
        if data.kind == "showcase":
            extra["tech_stack"] = data.tech_stack
        if data.kind == "teamup":
            extra.update(skills_needed=data.skills_needed, open=True)
        if data.kind == "review":
            if user.role not in MEMBER_ROLES:
                raise Forbidden("Only members can review companies.")
            company = await self.session.get(User, data.company_id)
            if company is None or company.role != Role.COMPANY or company.status != AccountStatus.ACTIVE:
                raise BadRequest("Choose a verified company.")
            dup = (await self.session.execute(select(Post.id).where(
                Post.kind == "review", Post.author_id == user.id, Post.extra["company_id"].astext == str(company.id)).limit(1))).first()
            if dup:
                raise Conflict("You have already reviewed this company.")
            extra.update(company_id=str(company.id), rating=data.rating, role=data.role)
        if data.kind == "story":
            extra["consent"] = True
        if data.group_id:
            await self._group_access(data.group_id, user, write=True)
            if data.kind not in ("discussion", "question"):
                raise BadRequest("Groups have discussions and questions.")
        if data.image_id:
            from app.models import Upload

            up = await self.session.get(Upload, data.image_id)
            if up is None or up.owner_id != user.id or not up.is_public:
                raise BadRequest("Upload the image first.")
        status = "pending" if (data.kind in NEEDS_APPROVAL and not is_mod(user)) or data.kind in PRIVATE_KINDS else "published"
        p = Post(author_id=user.id, kind=data.kind, title=data.title, body=data.body, field=data.field.value if data.field else None,
                 tags=data.tags, link_url=data.link_url, image_id=data.image_id, group_id=data.group_id, extra=extra, status=status)
        self.session.add(p)
        await self.session.flush()
        if status == "pending" and data.kind in NEEDS_APPROVAL:
            await _tell_mods(self.session, f"New {data.kind} to approve: {data.title}", "/admin/community")
        if data.kind == "feedback":
            await _tell_mods(self.session, f"New feedback: {data.title}", "/admin/community?tab=feedback")
        elif user.role in MEMBER_ROLES:
            from app.services.phase4_service import record_activity

            await record_activity(self.session, user.id, "post")
        await self.session.commit()
        return (await self._outs([p], user))[0]

    async def update(self, user: User, post_id: uuid.UUID, data: PostUpdate) -> PostOut:
        p = await self.session.get(Post, post_id)
        if p is None or p.author_id != user.id:
            raise NotFound("Post not found.")
        p.title, p.body, p.tags, p.link_url = data.title, data.body, data.tags, data.link_url
        if p.kind in NEEDS_APPROVAL and p.status == "published" and not is_mod(user):
            p.status = "pending"
        await self.session.commit()
        return (await self._outs([p], user))[0]

    async def delete(self, user: User, post_id: uuid.UUID) -> None:
        p = await self.session.get(Post, post_id)
        if p is None or (p.author_id != user.id and not is_mod(user)):
            raise NotFound("Post not found.")
        await self.session.delete(p)
        await self.session.commit()

    async def comment(self, user: User, post_id: uuid.UUID, data: CommentIn) -> PostDetail:
        p = await self.session.get(Post, post_id)
        if p is None or p.status not in ("published",) and not (p.kind == "feedback" and is_mod(user)):
            raise NotFound("Post not found.")
        if p.group_id:
            await self._group_access(p.group_id, user, write=True)
        self.session.add(Comment(post_id=p.id, author_id=user.id, body=data.body))
        p.comment_count += 1
        if p.author_id != user.id:
            word = "answered your question" if p.kind == "question" else "replied to"
            add_notification(self.session, p.author_id, "post_reply", f"{user.full_name} {word}: {p.title}", data.body[:140], f"/community/post/{p.id}")
        if user.role in MEMBER_ROLES:
            # Fix List 2 #26: answering counts for the daily streak.
            from app.services.phase4_service import record_activity

            await record_activity(self.session, user.id, "answer")
        await self.session.commit()
        return await self.get(p.id, user)

    async def delete_comment(self, user: User, comment_id: uuid.UUID) -> None:
        c = await self.session.get(Comment, comment_id)
        if c is None or (c.author_id != user.id and not is_mod(user)):
            raise NotFound("Comment not found.")
        p = await self.session.get(Post, c.post_id)
        if p:
            p.comment_count = max(0, p.comment_count - 1)
            if p.accepted_comment_id == c.id:
                p.accepted_comment_id = None
        await self.session.delete(c)
        await self.session.commit()

    async def vote(self, user: User, kind: str, target_id: uuid.UUID, on: bool) -> int:
        target = await self.session.get(Post if kind == "post" else Comment, target_id)
        if target is None:
            raise NotFound("Not found.")
        if target.author_id == user.id:
            raise BadRequest("You can't upvote your own post.")
        if on:
            res = await self.session.execute(insert(Vote).values(user_id=user.id, target_kind=kind, target_id=target_id).on_conflict_do_nothing())
            if res.rowcount:  # type: ignore[attr-defined]
                target.score += 1
                await award(self.session, target.author_id, "upvote", uuid.uuid5(target_id, str(user.id)))
        else:
            res = await self.session.execute(delete(Vote).where(Vote.user_id == user.id, Vote.target_kind == kind, Vote.target_id == target_id))
            if res.rowcount:  # type: ignore[attr-defined]
                target.score = max(0, target.score - 1)
                await self.session.execute(delete(PointsEntry).where(
                    PointsEntry.user_id == target.author_id, PointsEntry.reason == "upvote",
                    PointsEntry.ref_id == uuid.uuid5(target_id, str(user.id))))
        await self.session.commit()
        return target.score

    async def accept(self, user: User, post_id: uuid.UUID, comment_id: uuid.UUID) -> PostDetail:
        p = await self.session.get(Post, post_id)
        c = await self.session.get(Comment, comment_id)
        if p is None or p.author_id != user.id or p.kind != "question" or c is None or c.post_id != p.id:
            raise NotFound("Not found.")
        p.accepted_comment_id = c.id
        if c.author_id != user.id:
            await award(self.session, c.author_id, "accepted_answer", c.id)
            add_notification(self.session, c.author_id, "answer_accepted", f"Your answer was marked correct: {p.title}", None, f"/community/post/{p.id}")
        await self.session.commit()
        return await self.get(p.id, user)

    # #36 team-up requests
    async def request_join(self, user: User, post_id: uuid.UUID, message: str | None) -> PostDetail:
        p = await self.session.get(Post, post_id)
        if p is None or p.kind != "teamup" or p.status != "published":
            raise NotFound("Team-up post not found.")
        if p.author_id == user.id:
            raise BadRequest("This is your own post.")
        try:
            self.session.add(PostRequest(post_id=p.id, user_id=user.id, message=message))
            await self.session.flush()
        except IntegrityError as exc:
            await self.session.rollback()
            raise Conflict("You already asked to join.") from exc
        add_notification(self.session, p.author_id, "teamup_request", f"{user.full_name} wants to join: {p.title}", message, f"/community/post/{p.id}")
        await self.session.commit()
        return await self.get(p.id, user)

    async def decide_request(self, user: User, request_id: uuid.UUID, status: str) -> PostDetail:
        r = await self.session.get(PostRequest, request_id)
        p = await self.session.get(Post, r.post_id) if r else None
        if r is None or p is None or p.author_id != user.id:
            raise NotFound("Request not found.")
        r.status = status
        add_notification(self.session, r.user_id, f"teamup_{status}",
                         f"Your request to join \"{p.title}\" was {status}" + (". You can message each other now." if status == "accepted" else ""),
                         None, f"/community/post/{p.id}")
        await self.session.commit()
        return await self.get(p.id, user)

    async def set_open(self, user: User, post_id: uuid.UUID, open_: bool) -> PostOut:
        p = await self.session.get(Post, post_id)
        if p is None or p.author_id != user.id:
            raise NotFound("Post not found.")
        p.status = "published" if open_ else "closed"
        await self.session.commit()
        return (await self._outs([p], user))[0]

    # reports + moderation
    async def report(self, user: User, kind: str, target_id: uuid.UUID, data: ReportIn) -> None:
        target = await self.session.get(Post if kind == "post" else Comment, target_id)
        if target is None:
            raise NotFound("Not found.")
        try:
            self.session.add(ContentReport(target_kind=kind, target_id=target_id, reporter_id=user.id, reason=data.reason, details=data.details))
            await self.session.flush()
        except IntegrityError as exc:
            await self.session.rollback()
            raise Conflict("You already reported this.") from exc
        n = (await self.session.execute(select(func.count()).where(
            ContentReport.target_kind == kind, ContentReport.target_id == target_id, ContentReport.status == "open"))).scalar_one()
        if n >= AUTO_HIDE_REPORTS:
            target.status = "hidden"
        await self.session.commit()

    async def moderate(self, admin: User, post_id: uuid.UUID, status: str) -> PostOut:
        p = await self.session.get(Post, post_id)
        if p is None:
            raise NotFound("Post not found.")
        was = p.status
        p.status = status
        if was == "pending" and status == "published":
            if p.kind in ("showcase", "story"):
                await award(self.session, p.author_id, f"{p.kind}_approved", p.id)
            add_notification(self.session, p.author_id, "post_approved", f"Your post is live: {p.title}", None, f"/community/post/{p.id}")
        log_action(self.session, admin, f"post.{status}", "post", p.id, f'Set {p.kind} "{p.title}" to {status}')
        await self.session.commit()
        return (await self._outs([p], admin))[0]

    async def queue(self, admin: User) -> list[PostOut]:
        rows = (await self.session.execute(
            select(Post).where(Post.status == "pending", Post.kind.in_(NEEDS_APPROVAL)).order_by(Post.created_at)
        )).scalars().all()
        return await self._outs(list(rows), admin)

    async def reports(self, status: str) -> list[ContentReportOut]:
        rows = (await self.session.execute(
            select(ContentReport).where(ContentReport.status == status).order_by(ContentReport.created_at.desc()).limit(100)
        )).scalars().all()
        users = await people(self.session, {r.reporter_id for r in rows})
        out = []
        for r in rows:
            target = await self.session.get(Post if r.target_kind == "post" else Comment, r.target_id)
            if target is None or r.reporter_id not in users:
                continue
            post_id = target.id if r.target_kind == "post" else target.post_id  # type: ignore[union-attr]
            preview = (target.title + ": " if r.target_kind == "post" else "") + target.body[:200]  # type: ignore[union-attr]
            out.append(ContentReportOut(id=r.id, target_kind=r.target_kind, target_id=r.target_id, reason=r.reason, details=r.details,
                                        status=r.status, created_at=r.created_at, reporter=person_ref(users[r.reporter_id]),
                                        preview=preview, link=f"/community/post/{post_id}"))
        return out

    async def act_report(self, admin: User, report_id: uuid.UUID, data: ReportActionIn) -> None:
        r = await self.session.get(ContentReport, report_id)
        if r is None:
            raise NotFound("Report not found.")
        await self.session.execute(update(ContentReport).where(
            ContentReport.target_kind == r.target_kind, ContentReport.target_id == r.target_id, ContentReport.status == "open"
        ).values(status=data.status))
        target = await self.session.get(Post if r.target_kind == "post" else Comment, r.target_id)
        if target is not None:
            target.status = "hidden" if data.hide else ("published" if target.status == "hidden" and data.status == "dismissed" else target.status)
        log_action(self.session, admin, "content_report", r.target_kind, r.target_id, f"Report {data.status}{' and hidden' if data.hide else ''}")
        await self.session.commit()


async def _tell_mods(session: AsyncSession, title: str, link: str) -> None:
    admins = (await session.execute(select(User).where(User.role == Role.ADMIN, User.status == AccountStatus.ACTIVE))).scalars().all()
    for a in admins:
        if a.can(AdminPermission.COMMUNITY):
            add_notification(session, a.id, "community_review", title, None, link)


# ---------------------------------------------------------------- groups
class GroupService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def _out(self, g: Group, viewer: User | None) -> GroupOut:
        members = (await self.session.execute(select(func.count()).where(GroupMember.group_id == g.id, GroupMember.status == "active"))).scalar_one()
        my = await self.session.get(GroupMember, (g.id, viewer.id)) if viewer else None
        lead = (await people(self.session, {g.lead_id})).get(g.lead_id) if g.lead_id else None  # type: ignore[arg-type]
        active = my is not None and my.status == "active"
        manage = is_mod(viewer) or (viewer is not None and g.lead_id == viewer.id)
        return GroupOut(id=g.id, kind=g.kind, name=g.name, slug=g.slug, description=g.description, city=g.city, topic=g.topic,
                        schedule=g.schedule, is_private=g.is_private, requires_approval=g.requires_approval, status=g.status,
                        members=int(members), lead=person_ref(lead) if lead else None, my_status=my.status if my else None,
                        meet_link=g.meet_link if (active or manage) else None, can_manage=manage)

    async def browse(self, viewer: User | None, kind: str | None, city: str | None) -> list[GroupOut]:
        stmt = select(Group).where(Group.status == "active").order_by(Group.kind, Group.name)
        if kind:
            stmt = stmt.where(Group.kind == kind)
        if city:
            stmt = stmt.where(func.lower(Group.city) == city.strip().lower())
        return [await self._out(g, viewer) for g in (await self.session.execute(stmt)).scalars().all()]

    async def get(self, slug: str, viewer: User | None) -> GroupOut:
        g = (await self.session.execute(select(Group).where(Group.slug == slug.lower()))).scalar_one_or_none()
        if g is None or (g.status != "active" and not is_mod(viewer)):
            raise NotFound("Group not found.")
        return await self._out(g, viewer)

    async def create(self, user: User, data: GroupIn) -> GroupOut:
        if data.kind in ("chapter", "circle") and not is_mod(user):
            raise Forbidden("City chapters and circles are created by admins.")
        if user.role == Role.COMPANY:
            raise Forbidden("Members create study groups.")
        if (await self.session.execute(select(Group.id).where(Group.slug == data.slug))).first():
            raise Conflict("This link is taken.")
        lead_id = data.lead_id if (data.lead_id and is_mod(user)) else (None if user.role == Role.ADMIN else user.id)
        g = Group(kind=data.kind, name=data.name, slug=data.slug, description=data.description, city=data.city, topic=data.topic,
                  meet_link=data.meet_link, schedule=data.schedule, lead_id=lead_id, created_by=user.id,
                  is_private=data.is_private or data.kind == "circle", requires_approval=data.requires_approval or data.kind == "circle")
        self.session.add(g)
        await self.session.flush()
        if lead_id:
            self.session.add(GroupMember(group_id=g.id, user_id=lead_id, status="active", role="lead"))
        await self.session.commit()
        return await self._out(g, user)

    async def update(self, user: User, group_id: uuid.UUID, data: GroupIn) -> GroupOut:
        g = await self.session.get(Group, group_id)
        if g is None or not (is_mod(user) or g.lead_id == user.id):
            raise NotFound("Group not found.")
        for k in ("name", "description", "city", "topic", "meet_link", "schedule", "is_private", "requires_approval"):
            setattr(g, k, getattr(data, k))
        if g.kind == "circle":
            g.is_private = g.requires_approval = True
        if is_mod(user) and data.lead_id and data.lead_id != g.lead_id:
            g.lead_id = data.lead_id
            await self.session.execute(insert(GroupMember).values(group_id=g.id, user_id=data.lead_id, status="active", role="lead")
                                       .on_conflict_do_update(index_elements=["group_id", "user_id"], set_={"status": "active", "role": "lead"}))
        await self.session.commit()
        return await self._out(g, user)

    async def join(self, user: User, group_id: uuid.UUID, message: str | None) -> GroupOut:
        g = await self.session.get(Group, group_id)
        if g is None or g.status != "active":
            raise NotFound("Group not found.")
        if g.kind == "circle" and user.role not in MEMBER_ROLES:
            raise Forbidden("This circle is for members.")
        status = "pending" if g.requires_approval else "active"
        await self.session.execute(insert(GroupMember).values(group_id=g.id, user_id=user.id, status=status, message=message).on_conflict_do_nothing())
        if status == "pending":
            if g.lead_id:
                add_notification(self.session, g.lead_id, "group_request", f"{user.full_name} wants to join {g.name}", message, f"/community/groups/{g.slug}")
            else:
                await _tell_mods(self.session, f"{user.full_name} wants to join {g.name}", f"/community/groups/{g.slug}")
        await self.session.commit()
        return await self._out(g, user)

    async def leave(self, user: User, group_id: uuid.UUID) -> GroupOut:
        g = await self.session.get(Group, group_id)
        if g is None:
            raise NotFound("Group not found.")
        await self.session.execute(delete(GroupMember).where(GroupMember.group_id == g.id, GroupMember.user_id == user.id))
        if g.lead_id == user.id:
            g.lead_id = None
        await self.session.commit()
        return await self._out(g, user)

    async def members(self, viewer: User, group_id: uuid.UUID) -> list[GroupMemberOut]:
        g = await self.session.get(Group, group_id)
        if g is None:
            raise NotFound("Group not found.")
        manage = is_mod(viewer) or g.lead_id == viewer.id
        mine = await self.session.get(GroupMember, (g.id, viewer.id))
        if not manage and not (mine and mine.status == "active"):
            raise Forbidden("Members only.")
        stmt = select(GroupMember).where(GroupMember.group_id == g.id)
        if not manage:
            stmt = stmt.where(GroupMember.status == "active")
        rows = (await self.session.execute(stmt.order_by(GroupMember.status, GroupMember.created_at))).scalars().all()
        users = await people(self.session, {r.user_id for r in rows})
        return [GroupMemberOut(person=person_ref(users[r.user_id]), status=r.status, role=r.role,
                               message=r.message if manage else None, created_at=r.created_at) for r in rows if r.user_id in users]

    async def decide(self, viewer: User, group_id: uuid.UUID, user_id: uuid.UUID, approve: bool) -> list[GroupMemberOut]:
        g = await self.session.get(Group, group_id)
        if g is None or not (is_mod(viewer) or g.lead_id == viewer.id):
            raise NotFound("Group not found.")
        if approve:
            await self.session.execute(update(GroupMember).where(GroupMember.group_id == g.id, GroupMember.user_id == user_id).values(status="active"))
            add_notification(self.session, user_id, "group_joined", f"You are now a member of {g.name}", None, f"/community/groups/{g.slug}")
        else:
            await self.session.execute(delete(GroupMember).where(GroupMember.group_id == g.id, GroupMember.user_id == user_id))
        await self.session.commit()
        return await self.members(viewer, group_id)


# ---------------------------------------------------------------- polls
class PollService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def _out(self, p: Poll, viewer: User | None) -> PollOut:
        rows = dict((await self.session.execute(select(PollVote.option, func.count()).where(PollVote.poll_id == p.id).group_by(PollVote.option))).all())
        counts = [int(rows.get(i, 0)) for i in range(len(p.options))]
        mine = None
        if viewer:
            v = await self.session.get(PollVote, (p.id, viewer.id))
            mine = v.option if v else None
        active = p.is_active and (p.closes_at is None or p.closes_at > utcnow())
        return PollOut(id=p.id, question=p.question, options=p.options, counts=counts, total=sum(counts), my_vote=mine,
                       closes_at=p.closes_at, is_active=active, created_at=p.created_at)

    async def browse(self, viewer: User | None, active_only: bool) -> list[PollOut]:
        stmt = select(Poll).order_by(Poll.created_at.desc()).limit(30)
        outs = [await self._out(p, viewer) for p in (await self.session.execute(stmt)).scalars().all()]
        return [o for o in outs if o.is_active] if active_only else outs

    async def create(self, admin: User, data: PollIn) -> PollOut:
        p = Poll(question=data.question, options=data.options, closes_at=data.closes_at, created_by=admin.id)
        self.session.add(p)
        log_action(self.session, admin, "poll.create", "poll", None, f"Created poll: {data.question}")
        await self.session.commit()
        return await self._out(p, admin)

    async def close(self, admin: User, poll_id: uuid.UUID) -> PollOut:
        p = await self.session.get(Poll, poll_id)
        if p is None:
            raise NotFound("Poll not found.")
        p.is_active = False
        await self.session.commit()
        return await self._out(p, admin)

    async def vote(self, user: User, poll_id: uuid.UUID, option: int) -> PollOut:
        p = await self.session.get(Poll, poll_id)
        if p is None:
            raise NotFound("Poll not found.")
        out = await self._out(p, user)
        if not out.is_active:
            raise BadRequest("This poll is closed.")
        if not 0 <= option < len(p.options):
            raise BadRequest("Choose an option.")
        await self.session.execute(insert(PollVote).values(poll_id=p.id, user_id=user.id, option=option)
                                   .on_conflict_do_update(index_elements=["poll_id", "user_id"], set_={"option": option}))
        await self.session.commit()
        return await self._out(p, user)


# ---------------------------------------------------------------- points, invites, ambassadors, mentors
class GrowthService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def leaderboard(self, viewer: User | None, month: str | None) -> LeaderboardOut:
        label, start, end = month_bounds(month)
        rows = (await self.session.execute(
            select(PointsEntry.user_id, func.sum(PointsEntry.points).label("pts"))
            .join(User, User.id == PointsEntry.user_id)
            .where(PointsEntry.created_at >= start, PointsEntry.created_at < end, User.status == AccountStatus.ACTIVE)
            .group_by(PointsEntry.user_id).order_by(func.sum(PointsEntry.points).desc()).limit(20)
        )).all()
        users = await people(self.session, {r[0] for r in rows})
        out = LeaderboardOut(month=label, rows=[LeaderRow(rank=i + 1, person=person_ref(users[uid]), points=int(pts))
                                                 for i, (uid, pts) in enumerate(rows) if uid in users])
        if viewer:
            out.my_points = int((await self.session.execute(select(func.coalesce(func.sum(PointsEntry.points), 0)).where(
                PointsEntry.user_id == viewer.id, PointsEntry.created_at >= start, PointsEntry.created_at < end))).scalar_one())
            out.my_total = int((await self.session.execute(select(func.coalesce(func.sum(PointsEntry.points), 0)).where(
                PointsEntry.user_id == viewer.id))).scalar_one())
        return out

    def invite_code(self, user: User) -> str:
        return user.profile.username if user.profile and user.profile.username else str(user.id).replace("-", "")[:10]

    async def invite(self, user: User) -> InviteOut:
        joined = (await self.session.execute(select(func.count()).where(User.referred_by == user.id))).scalar_one()
        qualified = (await self.session.execute(select(func.count()).where(PointsEntry.user_id == user.id, PointsEntry.reason == "referral"))).scalar_one()
        return InviteOut(code=self.invite_code(user), joined=int(joined), qualified=int(qualified))

    # ---- ambassadors (#44)
    async def apply_ambassador(self, user: User, data: AmbassadorApplyIn) -> AmbassadorDashboard:
        if user.role != Role.STUDENT:
            raise Forbidden("Campus ambassadors are students.")
        existing = await self.session.get(Ambassador, user.id)
        if existing and existing.status in ("pending", "active"):
            raise Conflict("You have already applied.")
        if existing:
            existing.university, existing.motivation, existing.status = data.university, data.motivation, "pending"
        else:
            self.session.add(Ambassador(user_id=user.id, university=data.university, motivation=data.motivation))
        await _tell_mods(self.session, f"New ambassador application: {user.full_name} ({data.university})", "/admin/community?tab=ambassadors")
        await self.session.commit()
        return await self.ambassador_dashboard(user)

    async def _referrals(self, since: datetime | None = None) -> dict[uuid.UUID, int]:
        stmt = select(User.referred_by, func.count()).where(User.referred_by.is_not(None)).group_by(User.referred_by)
        if since:
            stmt = stmt.where(User.created_at >= since)
        return {k: int(v) for k, v in (await self.session.execute(stmt)).all()}

    async def ambassador_dashboard(self, user: User) -> AmbassadorDashboard:
        a = await self.session.get(Ambassador, user.id)
        inv = await self.invite(user)
        _, start, _ = month_bounds(None)
        month = await self._referrals(start)
        uni_members = 0
        rank = None
        tasks: list[TaskOut] = []
        if a:
            uni_members = int((await self.session.execute(select(func.count()).select_from(Profile).where(
                func.lower(Profile.institution).contains(a.university.lower()[:60])))).scalar_one())
        if a and a.status == "active":
            actives = (await self.session.execute(select(Ambassador.user_id).where(Ambassador.status == "active"))).scalars().all()
            ordered = sorted(actives, key=lambda uid: -month.get(uid, 0))
            rank = ordered.index(user.id) + 1 if user.id in ordered else None
            done = set((await self.session.execute(select(AmbassadorTaskDone.task_id).where(AmbassadorTaskDone.user_id == user.id))).scalars().all())
            for t in (await self.session.execute(select(AmbassadorTask).order_by(AmbassadorTask.created_at.desc()).limit(30))).scalars().all():
                tasks.append(TaskOut(id=t.id, title=t.title, details=t.details, due_date=t.due_date, done=t.id in done))
        return AmbassadorDashboard(status=a.status if a else None, university=a.university if a else None, invite_code=inv.code,
                                   joined=inv.joined, joined_this_month=month.get(user.id, 0), university_members=uni_members, rank=rank, tasks=tasks)

    async def task_done(self, user: User, task_id: uuid.UUID, done: bool) -> AmbassadorDashboard:
        a = await self.session.get(Ambassador, user.id)
        if a is None or a.status != "active":
            raise Forbidden("Only active ambassadors.")
        if await self.session.get(AmbassadorTask, task_id) is None:
            raise NotFound("Task not found.")
        if done:
            await self.session.execute(insert(AmbassadorTaskDone).values(task_id=task_id, user_id=user.id).on_conflict_do_nothing())
            await award(self.session, user.id, "ambassador_task", task_id)
        else:
            await self.session.execute(delete(AmbassadorTaskDone).where(AmbassadorTaskDone.task_id == task_id, AmbassadorTaskDone.user_id == user.id))
            await self.session.execute(delete(PointsEntry).where(PointsEntry.user_id == user.id, PointsEntry.reason == "ambassador_task", PointsEntry.ref_id == task_id))
        await self.session.commit()
        return await self.ambassador_dashboard(user)

    async def ambassadors(self, status: str | None, with_private: bool) -> list[AmbassadorOut]:
        stmt = select(Ambassador).order_by(Ambassador.university)
        if status:
            stmt = stmt.where(Ambassador.status == status)
        rows = (await self.session.execute(stmt)).scalars().all()
        users = await people(self.session, {r.user_id for r in rows})
        refs = await self._referrals()
        return [AmbassadorOut(person=person_ref(users[r.user_id]), university=r.university, status=r.status,
                              motivation=r.motivation if with_private else None, referrals=refs.get(r.user_id, 0) if with_private else 0,
                              created_at=r.created_at) for r in rows if r.user_id in users]

    async def set_ambassador(self, admin: User, user_id: uuid.UUID, status: str) -> list[AmbassadorOut]:
        a = await self.session.get(Ambassador, user_id)
        if a is None:
            raise NotFound("Application not found.")
        a.status = status
        a.approved_by = admin.id
        add_notification(self.session, user_id, f"ambassador_{status}",
                         f"You are now the Campus Ambassador for {a.university}!" if status == "active" else "Your ambassador status changed.",
                         None, "/dashboard/ambassador")
        log_action(self.session, admin, f"ambassador.{status}", "user", user_id, f"Ambassador {a.university}: {status}")
        await self.session.commit()
        return await self.ambassadors(None, True)

    async def tasks(self) -> list[TaskOut]:
        rows = (await self.session.execute(select(AmbassadorTask).order_by(AmbassadorTask.created_at.desc()))).scalars().all()
        counts = dict((await self.session.execute(select(AmbassadorTaskDone.task_id, func.count()).group_by(AmbassadorTaskDone.task_id))).all())
        return [TaskOut(id=t.id, title=t.title, details=t.details, due_date=t.due_date, done_count=int(counts.get(t.id, 0))) for t in rows]

    async def add_task(self, admin: User, data: TaskIn) -> list[TaskOut]:
        self.session.add(AmbassadorTask(title=data.title, details=data.details, due_date=data.due_date, created_by=admin.id))
        ids = (await self.session.execute(select(Ambassador.user_id).where(Ambassador.status == "active"))).scalars().all()
        for uid in ids:
            add_notification(self.session, uid, "ambassador_task", f"New ambassador task: {data.title}", None, "/dashboard/ambassador")
        await self.session.commit()
        return await self.tasks()

    async def delete_task(self, admin: User, task_id: uuid.UUID) -> list[TaskOut]:
        await self.session.execute(delete(AmbassadorTask).where(AmbassadorTask.id == task_id))
        await self.session.commit()
        return await self.tasks()

    # ---- mentorship (#17)
    async def become_mentor(self, user: User, data: MentorIn) -> MentorOut:
        if user.role not in (Role.PROFESSIONAL, Role.FREELANCER):
            raise Forbidden("Mentors are professionals and freelancers.")
        m = await self.session.get(Mentor, user.id)
        fields = [f.value for f in data.fields]
        if m is None:
            m = Mentor(user_id=user.id, fields=fields, experience=data.experience, availability=data.availability)
            self.session.add(m)
            await _tell_mods(self.session, f"New mentor application: {user.full_name}", "/admin/community?tab=mentors")
        else:
            m.fields, m.experience, m.availability = fields, data.experience, data.availability
            if m.status == "removed":
                m.status = "pending"
        await self.session.commit()
        return (await self._mentor_outs([m]))[0]

    async def _mentor_outs(self, rows: list[Mentor]) -> list[MentorOut]:
        users = await people(self.session, {m.user_id for m in rows})
        return [MentorOut(person=person_ref(users[m.user_id]), headline=users[m.user_id].profile.headline if users[m.user_id].profile else None,
                          fields=m.fields, experience=m.experience, availability=m.availability, status=m.status)
                for m in rows if m.user_id in users]

    async def mentors(self, status: str, field: str | None) -> list[MentorOut]:
        stmt = select(Mentor).where(Mentor.status == status)
        if field:
            stmt = stmt.where(Mentor.fields.any(field))
        return await self._mentor_outs(list((await self.session.execute(stmt)).scalars().all()))

    async def my_mentor(self, user: User) -> MentorOut | None:
        m = await self.session.get(Mentor, user.id)
        return (await self._mentor_outs([m]))[0] if m else None

    async def set_mentor(self, admin: User, user_id: uuid.UUID, status: str) -> list[MentorOut]:
        m = await self.session.get(Mentor, user_id)
        if m is None:
            raise NotFound("Mentor not found.")
        m.status, m.approved_by = status, admin.id
        if status == "approved":
            await award(self.session, user_id, "mentor_approved", user_id)
            add_notification(self.session, user_id, "mentor_approved", "You are now a mentor on Tech Family Hub!", None, "/dashboard/mentorship")
        log_action(self.session, admin, f"mentor.{status}", "user", user_id, f"Mentor status: {status}")
        await self.session.commit()
        return await self.mentors("pending", None)

    async def request_session(self, user: User, mentor_id: uuid.UUID, data: MentorshipIn) -> list[MentorshipOut]:
        m = await self.session.get(Mentor, mentor_id)
        if m is None or m.status != "approved":
            raise NotFound("Mentor not found.")
        if mentor_id == user.id:
            raise BadRequest("You can't book yourself.")
        open_count = (await self.session.execute(select(func.count()).where(
            MentorshipRequest.student_id == user.id, MentorshipRequest.status == "pending"))).scalar_one()
        if open_count >= 3:
            raise BadRequest("You have 3 requests waiting. Wait for an answer first.")
        self.session.add(MentorshipRequest(mentor_id=mentor_id, student_id=user.id, topic=data.topic, message=data.message, proposed_time=data.proposed_time))
        add_notification(self.session, mentor_id, "mentorship_request", f"{user.full_name} asked for a session: {data.topic}", None, "/dashboard/mentorship")
        await self.session.commit()
        return await self.sessions(user)

    async def sessions(self, user: User) -> list[MentorshipOut]:
        rows = (await self.session.execute(select(MentorshipRequest).where(
            or_(MentorshipRequest.mentor_id == user.id, MentorshipRequest.student_id == user.id)
        ).order_by(MentorshipRequest.created_at.desc()).limit(100))).scalars().all()
        users = await people(self.session, {r.mentor_id for r in rows} | {r.student_id for r in rows})
        return [MentorshipOut(id=r.id, mentor=person_ref(users[r.mentor_id]), student=person_ref(users[r.student_id]), topic=r.topic,
                              message=r.message, proposed_time=r.proposed_time, status=r.status, response=r.response, created_at=r.created_at)
                for r in rows if r.mentor_id in users and r.student_id in users]

    async def decide_session(self, user: User, request_id: uuid.UUID, data: MentorshipDecideIn) -> list[MentorshipOut]:
        r = await self.session.get(MentorshipRequest, request_id)
        if r is None or r.mentor_id != user.id:
            raise NotFound("Request not found.")
        r.status, r.response = data.status, data.response
        add_notification(self.session, r.student_id, f"mentorship_{data.status}",
                         f"Your mentorship request \"{r.topic}\" was {data.status}", data.response, "/dashboard/mentorship")
        await self.session.commit()
        return await self.sessions(user)


async def on_profile_progress(session: AsyncSession, user: User, percent: int) -> None:
    """#45 the inviter gets points once their friend's profile is at least 60% complete."""
    if user.referred_by and percent >= 60:
        await award(session, user.referred_by, "referral", user.id)
        await session.commit()

