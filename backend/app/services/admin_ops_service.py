"""#107 one moderation queue, #110 monthly report."""

from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Date, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import LOCAL_TZ, today_local
from app.models import (
    Ambassador,
    Application,
    ClientProject,
    ContactMessage,
    ContentReport,
    ConversationReport,
    Event,
    EventRegistration,
    GigOrder,
    Mentor,
    Opportunity,
    OpportunityReport,
    Post,
    Profile,
    SkillTest,
    TestAttempt,
    User,
)
from app.models.enums import (
    AccountStatus,
    AdminPermission,
    OpportunityStatus,
    ReportStatus,
    Role,
)


async def _count(session: AsyncSession, stmt: Any) -> int:
    return int(
        (
            await session.execute(select(func.count()).select_from(stmt.subquery()))
        ).scalar_one()
    )


class AdminOpsService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # ---------------- #107 moderation queue
    async def queue(self, admin: User) -> list[dict[str, Any]]:
        """Everything waiting for review that this admin is allowed to handle, with a link to where it is handled."""
        s = self.session
        P = AdminPermission
        checks: list[tuple[str, str, str, Any]] = [
            (
                P.OPPORTUNITIES,
                "jobs",
                "/admin/opportunities?status=pending",
                select(Opportunity.id).where(
                    Opportunity.status == OpportunityStatus.PENDING
                ),
            ),
            (
                P.OPPORTUNITIES,
                "client_projects",
                "/admin/freelance",
                select(ClientProject.id).where(ClientProject.status == "pending"),
            ),
            (
                P.COMPANIES,
                "companies",
                "/admin/companies",
                select(User.id).where(
                    User.role == Role.COMPANY,
                    User.status == AccountStatus.PENDING_VERIFICATION,
                    User.company_owner_id.is_(None),
                ),
            ),
            (
                P.REPORTS,
                "job_reports",
                "/admin/reports",
                select(OpportunityReport.id).where(
                    OpportunityReport.status == ReportStatus.OPEN
                ),
            ),
            (
                P.REPORTS,
                "message_reports",
                "/admin/reports?tab=messages",
                select(ConversationReport.id).where(
                    ConversationReport.status == "open"
                ),
            ),
            (
                P.COMMUNITY,
                "tests",
                "/admin/tests",
                select(SkillTest.id).where(SkillTest.status == "pending"),
            ),
            (
                P.COMMUNITY,
                "posts",
                "/admin/community",
                select(Post.id).where(Post.status == "pending"),
            ),
            (
                P.COMMUNITY,
                "content_reports",
                "/admin/community",
                select(ContentReport.id).where(ContentReport.status == "open"),
            ),
            (
                P.COMMUNITY,
                "mentors",
                "/admin/community",
                select(Mentor.user_id).where(Mentor.status == "pending"),
            ),
            (
                P.COMMUNITY,
                "ambassadors",
                "/admin/community",
                select(Ambassador.user_id).where(Ambassador.status == "pending"),
            ),
            (
                P.MESSAGES,
                "contact_messages",
                "/admin/messages",
                select(ContactMessage.id).where(ContactMessage.handled.is_(False)),
            ),
        ]
        out = []
        for perm, key, href, stmt in checks:
            if admin.can(perm):
                out.append({"key": key, "count": await _count(s, stmt), "href": href})
        return out

    # ---------------- #110 monthly report
    async def monthly(self, month: str | None) -> dict[str, Any]:
        today = today_local()
        if month:
            y, m = (int(x) for x in month.split("-"))
            first = date(y, m, 1)
        else:
            first = today.replace(day=1)
        nxt = (first + timedelta(days=32)).replace(day=1)
        prev = (first - timedelta(days=1)).replace(day=1)
        start, end = _utc(first), _utc(nxt)
        pstart = _utc(prev)
        s = self.session

        async def between(
            model: Any, col: Any, a: datetime, b: datetime, *where: Any
        ) -> int:
            return await _count(
                s,
                select(model.id if hasattr(model, "id") else col).where(
                    col >= a, col < b, *where
                ),
            )

        users_now = await between(
            User, User.created_at, start, end, User.role != Role.ADMIN
        )
        users_prev = await between(
            User, User.created_at, pstart, start, User.role != Role.ADMIN
        )
        by_role = dict(
            (
                await s.execute(
                    select(User.role, func.count())
                    .where(
                        User.created_at >= start,
                        User.created_at < end,
                        User.role != Role.ADMIN,
                    )
                    .group_by(User.role)
                )
            ).all()
        )
        total_members = await _count(
            s, select(User.id).where(User.created_at < end, User.role != Role.ADMIN)
        )
        jobs_posted = await between(Opportunity, Opportunity.created_at, start, end)
        jobs_approved = await between(
            Opportunity,
            Opportunity.reviewed_at,
            start,
            end,
            Opportunity.status.in_(
                (
                    OpportunityStatus.APPROVED,
                    OpportunityStatus.EXPIRED,
                    OpportunityStatus.CLOSED,
                )
            ),
        )
        jobs_prev = await between(Opportunity, Opportunity.created_at, pstart, start)
        applications = await between(Application, Application.created_at, start, end)
        events = await between(
            Event, Event.starts_at, start, end, Event.status == "published"
        )
        attended = await between(
            EventRegistration, EventRegistration.checked_in_at, start, end
        )
        posts = await between(
            Post, Post.created_at, start, end, Post.status == "published"
        )
        tests_passed = await between(
            TestAttempt,
            TestAttempt.created_at,
            start,
            end,
            TestAttempt.passed.is_(True),
        )
        projects_done = await between(
            ClientProject, ClientProject.completed_at, start, end
        )
        gigs_done = await between(GigOrder, GigOrder.completed_at, start, end)
        day = cast(func.timezone(str(LOCAL_TZ), User.created_at), Date).label("day")
        daily = (
            await s.execute(
                select(day, func.count())
                .where(
                    User.created_at >= start,
                    User.created_at < end,
                    User.role != Role.ADMIN,
                )
                .group_by(day)
                .order_by(day)
            )
        ).all()
        fields = (
            await s.execute(
                select(func.unnest(Profile.fields).label("f"), func.count())
                .join(User, User.id == Profile.user_id)
                .where(User.created_at >= start, User.created_at < end)
                .group_by("f")
                .order_by(func.count().desc())
                .limit(5)
            )
        ).all()
        cities = (
            await s.execute(
                select(Profile.city, func.count())
                .join(User, User.id == Profile.user_id)
                .where(
                    User.created_at >= start,
                    User.created_at < end,
                    Profile.city.is_not(None),
                )
                .group_by(Profile.city)
                .order_by(func.count().desc())
                .limit(5)
            )
        ).all()
        return {
            "month": first.strftime("%Y-%m"),
            "label": first.strftime("%B %Y"),
            "new_members": users_now,
            "new_members_prev": users_prev,
            "growth_percent": round((users_now - users_prev) * 100 / users_prev, 1)
            if users_prev
            else None,
            "total_members": total_members,
            "new_by_role": {
                str(k.value if hasattr(k, "value") else k): v
                for k, v in by_role.items()
            },
            "jobs_posted": jobs_posted,
            "jobs_posted_prev": jobs_prev,
            "jobs_approved": jobs_approved,
            "applications": applications,
            "events": events,
            "event_check_ins": attended,
            "community_posts": posts,
            "tests_passed": tests_passed,
            "freelance_done": projects_done + gigs_done,
            "daily_signups": [{"day": d.isoformat(), "count": c} for d, c in daily],
            "top_fields": [{"field": f, "count": c} for f, c in fields],
            "top_cities": [{"city": c, "count": n} for c, n in cities],
        }


def _utc(d: date) -> datetime:
    return datetime.combine(d, time.min, tzinfo=LOCAL_TZ)
