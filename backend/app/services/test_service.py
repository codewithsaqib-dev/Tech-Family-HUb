"""#43 Skill tests. Creators: admins (live at once), companies and verified professionals (admin approves).
10-50 questions, shuffled questions and options each attempt, time limit, pass mark, 7-day wait after a fail."""

import random
import uuid
from datetime import timedelta
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import utcnow
from app.core.errors import BadRequest, Forbidden, NotFound
from app.models import SkillTest, TestAttempt, User
from app.models.enums import AccountStatus, AdminPermission, Role
from app.schemas.skill_test import (
    AttemptOut,
    AttemptQuestion,
    OwnTestOut,
    ResultOut,
    ReviewIn,
    SubmitIn,
    TestDetail,
    TestIn,
    TestSummary,
)
from app.services.audit import log_action
from app.services.notify import add_notification

RETAKE_WAIT = timedelta(days=7)
GRACE = timedelta(seconds=30)


def _summary(t: SkillTest) -> TestSummary:
    return TestSummary(
        id=t.id, title=t.title, skill=t.skill, level=t.level, creator_label=t.creator_label, creator_kind=t.creator_kind,
        time_limit_min=t.time_limit_min, pass_mark=t.pass_mark, question_count=len(t.questions), description=t.description,
    )


async def test_usable_for_job(session: AsyncSession, test_id: object, poster: User) -> bool:
    t = await session.get(SkillTest, test_id)
    return bool(t and t.status == "approved" and (t.creator_kind == "website" or t.company_id == poster.company_id))


async def best_passed_score(session: AsyncSession, user_id: object, test_id: object) -> int | None:
    stmt = select(func.max(TestAttempt.score)).where(
        TestAttempt.user_id == user_id, TestAttempt.test_id == test_id, TestAttempt.passed.is_(True)
    )
    return (await session.execute(stmt)).scalar_one_or_none()


async def passed_skills(session: AsyncSession, user_id: uuid.UUID) -> list[tuple[str, str]]:
    """(skill, creator label) of every test this member passed; shown as badges."""
    stmt = (
        select(SkillTest.skill, SkillTest.creator_label)
        .join(TestAttempt, TestAttempt.test_id == SkillTest.id)
        .where(TestAttempt.user_id == user_id, TestAttempt.passed.is_(True))
        .distinct()
    )
    return [(s, c) for s, c in (await session.execute(stmt)).all()]


class TestService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # ---------------- creating ----------------
    def _creator(self, user: User) -> tuple[str, str, uuid.UUID | None, bool]:
        """(kind, label, company_id, auto_approve)"""
        if user.role == Role.ADMIN:
            return "website", "Tech Family Hub", None, True
        if user.role == Role.COMPANY:
            if user.status != AccountStatus.ACTIVE:
                raise Forbidden("Your company must be verified before creating tests.")
            return "company", user.full_name, user.company_id, False
        if user.role == Role.PROFESSIONAL:
            if not (user.profile and user.profile.verified_at):
                raise Forbidden("Only verified professionals can create tests. Ask an admin to verify your profile.")
            return "professional", user.full_name, None, False
        raise Forbidden("Admins, companies and verified professionals can create tests.")

    async def create(self, user: User, data: TestIn) -> OwnTestOut:
        kind, label, company_id, auto = self._creator(user)
        if user.role == Role.ADMIN and not user.can(AdminPermission.COMMUNITY):
            raise Forbidden("You need the Community permission to create website tests.")
        t = SkillTest(
            creator_id=user.id, creator_kind=kind, creator_label=label, company_id=company_id, title=data.title,
            skill=data.skill, level=data.level, description=data.description, time_limit_min=data.time_limit_min,
            pass_mark=data.pass_mark, questions=[q.model_dump() for q in data.questions],
            status="approved" if auto else "pending", reviewed_by=user.id if auto else None,
        )
        self.session.add(t)
        await self.session.flush()
        if not auto:
            await self._tell_admins(f'New skill test to review: "{t.title}" by {label}')
        await self.session.commit()
        return await self._own_out(t)

    async def update(self, user: User, test_id: uuid.UUID, data: TestIn) -> OwnTestOut:
        t = await self._own(user, test_id)
        for k, v in data.model_dump().items():
            setattr(t, k, v)
        if t.creator_kind != "website":
            t.status, t.reject_reason, t.reviewed_by = "pending", None, None
            await self._tell_admins(f'Edited skill test to review: "{t.title}"')
        await self.session.commit()
        return await self._own_out(t)

    async def delete(self, user: User, test_id: uuid.UUID) -> None:
        t = await self._own(user, test_id)
        await self.session.delete(t)
        await self.session.commit()

    async def _own(self, user: User, test_id: uuid.UUID) -> SkillTest:
        t = await self.session.get(SkillTest, test_id)
        if t is None:
            raise NotFound("Test not found.")
        mine = t.creator_id == user.id or (t.company_id is not None and t.company_id == user.company_id and user.role == Role.COMPANY)
        if not mine and not (t.creator_kind == "website" and user.can(AdminPermission.COMMUNITY)):
            raise NotFound("Test not found.")
        return t

    async def _tell_admins(self, title: str) -> None:
        admins = (await self.session.execute(select(User).where(User.role == Role.ADMIN, User.status == AccountStatus.ACTIVE))).scalars().all()
        for a in admins:
            if a.can(AdminPermission.COMMUNITY):
                add_notification(self.session, a.id, "test_review", title, None, "/admin/tests")

    async def _own_out(self, t: SkillTest) -> OwnTestOut:
        n, passed = (await self.session.execute(
            select(func.count(), func.count().filter(TestAttempt.passed.is_(True)))
            .where(TestAttempt.test_id == t.id, TestAttempt.submitted_at.is_not(None))
        )).one()
        return OwnTestOut(
            **_summary(t).model_dump(), status=t.status, reject_reason=t.reject_reason, questions=t.questions,
            created_at=t.created_at, attempts=int(n), pass_rate=round(passed * 100 / n) if n else None,
        )

    async def mine(self, user: User) -> list[OwnTestOut]:
        stmt = select(SkillTest).order_by(SkillTest.created_at.desc())
        if user.role == Role.COMPANY:
            stmt = stmt.where(SkillTest.company_id == user.company_id)
        elif user.role == Role.ADMIN:
            stmt = stmt.where(SkillTest.creator_kind == "website")
        else:
            stmt = stmt.where(SkillTest.creator_id == user.id)
        return [await self._own_out(t) for t in (await self.session.execute(stmt)).scalars().all()]

    # ---------------- public ----------------
    async def browse(self, skill: str | None, level: str | None) -> list[TestSummary]:
        stmt = select(SkillTest).where(SkillTest.status == "approved").order_by(SkillTest.skill, SkillTest.level)
        if skill:
            stmt = stmt.where(func.lower(SkillTest.skill) == skill.strip().lower())
        if level:
            stmt = stmt.where(SkillTest.level == level)
        return [_summary(t) for t in (await self.session.execute(stmt.limit(300))).scalars().all()]

    async def for_jobs(self, user: User) -> list[TestSummary]:
        stmt = select(SkillTest).where(
            SkillTest.status == "approved",
            (SkillTest.creator_kind == "website") | (SkillTest.company_id == user.company_id),
        ).order_by(SkillTest.skill)
        return [_summary(t) for t in (await self.session.execute(stmt)).scalars().all()]

    async def detail(self, test_id: uuid.UUID, viewer: User | None) -> TestDetail:
        t = await self.session.get(SkillTest, test_id)
        if t is None or t.status != "approved":
            raise NotFound("Test not found.")
        out = TestDetail(**_summary(t).model_dump())
        if viewer:
            attempts = (await self.session.execute(
                select(TestAttempt).where(TestAttempt.test_id == t.id, TestAttempt.user_id == viewer.id).order_by(TestAttempt.created_at.desc())
            )).scalars().all()
            done = [a for a in attempts if a.submitted_at]
            out.my_best = max((a.score or 0 for a in done), default=None)
            out.passed = any(a.passed for a in done)
            last_fail = next((a for a in done if not a.passed), None)
            if done and not out.passed and last_fail and last_fail.submitted_at and last_fail.submitted_at + RETAKE_WAIT > utcnow():
                out.retake_after = last_fail.submitted_at + RETAKE_WAIT
            open_a = next((a for a in attempts if not a.submitted_at and a.deadline_at + GRACE > utcnow()), None)
            out.open_attempt_id = open_a.id if open_a else None
        return out

    # ---------------- taking ----------------
    def _attempt_out(self, t: SkillTest, a: TestAttempt) -> AttemptOut:
        qs = []
        for pos, qi in enumerate(a.question_order):
            q = t.questions[qi]
            qs.append(AttemptQuestion(index=pos, q=q["q"], options=[q["options"][o] for o in a.option_orders[pos]]))
        return AttemptOut(id=a.id, test_id=t.id, title=t.title, deadline_at=a.deadline_at, questions=qs)

    async def start(self, user: User, test_id: uuid.UUID) -> AttemptOut:
        if user.role == Role.ADMIN:
            raise Forbidden("Admins can't take tests.")
        d = await self.detail(test_id, user)
        t = await self.session.get(SkillTest, test_id)
        assert t is not None
        if d.open_attempt_id:
            a = await self.session.get(TestAttempt, d.open_attempt_id)
            assert a is not None
            return self._attempt_out(t, a)
        if d.passed:
            raise BadRequest("You already passed this test.")
        if d.retake_after:
            raise BadRequest(f"You can retake this test after {d.retake_after:%d %b %Y}.")
        order = list(range(len(t.questions)))
        random.shuffle(order)
        option_orders = []
        for _ in order:
            o = [0, 1, 2, 3]
            random.shuffle(o)
            option_orders.append(o)
        a = TestAttempt(test_id=t.id, user_id=user.id, deadline_at=utcnow() + timedelta(minutes=t.time_limit_min),
                        question_order=order, option_orders=option_orders)
        self.session.add(a)
        await self.session.commit()
        return self._attempt_out(t, a)

    async def submit(self, user: User, attempt_id: uuid.UUID, data: SubmitIn) -> ResultOut:
        a = await self.session.get(TestAttempt, attempt_id)
        if a is None or a.user_id != user.id:
            raise NotFound("Attempt not found.")
        if a.submitted_at:
            raise BadRequest("This attempt is already submitted.")
        t = await self.session.get(SkillTest, a.test_id)
        assert t is not None
        now = utcnow()
        late = now > a.deadline_at + GRACE
        correct = 0
        stored: list[int | None] = []
        for pos, qi in enumerate(a.question_order):
            chosen = data.answers[pos] if pos < len(data.answers) and not late else None
            original = a.option_orders[pos][chosen] if chosen is not None and 0 <= chosen <= 3 else None
            stored.append(original)
            if original is not None and original == t.questions[qi]["answer"]:
                correct += 1
        total = len(a.question_order)
        a.answers, a.submitted_at = stored, now
        a.score = round(correct * 100 / total) if total else 0
        a.passed = a.score >= t.pass_mark
        if a.passed:
            add_notification(self.session, user.id, "test_passed", f"You passed {t.title} ({a.score}%). Badge: {t.skill} Verified", None, "/dashboard/tests")
            # Fix List 2 #26: passing a test counts for the daily streak.
            from app.services.phase4_service import record_activity

            await record_activity(self.session, user.id, "test_passed")
        await self.session.commit()
        return ResultOut(attempt_id=a.id, test_id=t.id, title=t.title, skill=t.skill, score=a.score, passed=a.passed,
                         correct=correct, total=total, pass_mark=t.pass_mark, late=late, submitted_at=now)

    async def results(self, user: User) -> list[ResultOut]:
        rows = (await self.session.execute(
            select(TestAttempt, SkillTest).join(SkillTest, SkillTest.id == TestAttempt.test_id)
            .where(TestAttempt.user_id == user.id, TestAttempt.submitted_at.is_not(None))
            .order_by(TestAttempt.submitted_at.desc())
        )).all()
        return [ResultOut(attempt_id=a.id, test_id=t.id, title=t.title, skill=t.skill, score=a.score or 0, passed=bool(a.passed),
                          correct=round((a.score or 0) * len(a.question_order) / 100), total=len(a.question_order),
                          pass_mark=t.pass_mark, late=False, submitted_at=a.submitted_at) for a, t in rows]

    # ---------------- admin ----------------
    async def admin_list(self, status: str) -> list[OwnTestOut]:
        rows = (await self.session.execute(select(SkillTest).where(SkillTest.status == status).order_by(SkillTest.created_at))).scalars().all()
        return [await self._own_out(t) for t in rows]

    async def review(self, admin: User, test_id: uuid.UUID, data: ReviewIn) -> OwnTestOut:
        t = await self.session.get(SkillTest, test_id)
        if t is None:
            raise NotFound("Test not found.")
        t.status = "approved" if data.action == "approve" else "rejected"
        t.reject_reason = data.reason if data.action == "reject" else None
        t.reviewed_by = admin.id
        log_action(self.session, admin, f"test.{data.action}", "skill_test", t.id, f'{t.status.title()} test "{t.title}" by {t.creator_label}')
        if t.creator_id:
            add_notification(self.session, t.creator_id, f"test_{t.status}",
                             f'Your test "{t.title}" is {"approved and live" if t.status == "approved" else "not approved"}',
                             t.reject_reason, "/dashboard/tests")
        await self.session.commit()
        return await self._own_out(t)

