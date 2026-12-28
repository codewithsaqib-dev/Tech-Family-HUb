"""#34 notifications and #42 messaging."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.clock import utcnow
from app.core.errors import BadRequest, Forbidden, NotFound
from app.models import Conversation, ConversationReport, Message, User
from app.models.enums import BLOCKED_STATUSES, AccountStatus
from app.repositories.inbox_repo import ConversationRepository, NotificationRepository
from app.repositories.user_repo import UserRepository
from app.schemas.inbox import (
    ConversationDetail,
    ConversationOut,
    ConversationReportActionIn,
    ConversationReportIn,
    ConversationReportOut,
    MessageOut,
    NotificationList,
    NotificationOut,
    PersonRef,
)
from app.services.access import may_start_conversation
from app.services.audit import log_action
from app.services.notify import add_notification


def person_ref(user: User) -> PersonRef:
    p = user.profile
    return PersonRef(
        id=user.id,
        full_name=user.full_name,
        role=user.role,
        username=p.username if p and p.is_public else None,
        avatar_id=p.avatar_id if p else None,
        verified=bool(p and p.verified_at),
    )


async def people(session: AsyncSession, ids: set[uuid.UUID]) -> dict[uuid.UUID, User]:
    if not ids:
        return {}
    rows = (
        (
            await session.execute(
                select(User).options(selectinload(User.profile)).where(User.id.in_(ids))
            )
        )
        .scalars()
        .all()
    )
    return {u.id: u for u in rows}


class NotificationService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = NotificationRepository(session)

    async def latest(self, user: User) -> NotificationList:
        items = [
            NotificationOut.model_validate(n) for n in await self.repo.latest(user.id)
        ]
        return NotificationList(
            items=items, unread=await self.repo.unread_count(user.id)
        )

    async def counts(self, user: User) -> dict[str, int]:
        return {
            "notifications": await self.repo.unread_count(user.id),
            "messages": await ConversationRepository(self.session).unread_conversations(
                user.id
            ),
        }

    async def mark_read(
        self, user: User, ids: list[uuid.UUID] | None
    ) -> NotificationList:
        await self.repo.mark_read(user.id, utcnow(), ids)
        await self.session.commit()
        return await self.latest(user)


class InboxService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = ConversationRepository(session)
        self.users = UserRepository(session)

    def _side(self, conv: Conversation, user: User) -> str:
        if conv.user_a == user.id:
            return "a"
        if conv.user_b == user.id:
            return "b"
        raise NotFound("Conversation not found.")

    def _out(
        self, conv: Conversation, me: User, other: User, last: Message | None
    ) -> ConversationOut:
        side = self._side(conv, me)
        read_at = conv.a_read_at if side == "a" else conv.b_read_at
        unread = (
            last is not None
            and last.sender_id != me.id
            and (read_at is None or read_at < conv.last_message_at)
        )
        blocked = conv.blocked_by is not None
        return ConversationOut(
            id=conv.id,
            other=person_ref(other),
            last_message=last.body[:140] if last else None,
            last_message_at=conv.last_message_at,
            unread=unread,
            blocked=blocked,
            blocked_by_me=conv.blocked_by == me.id,
            can_send=not blocked and other.status not in BLOCKED_STATUSES,
        )

    async def inbox(self, me: User) -> list[ConversationOut]:
        convs = list(await self.repo.inbox(me.id))
        others = await people(
            self.session, {c.user_b if c.user_a == me.id else c.user_a for c in convs}
        )
        lasts = await self.repo.last_messages([c.id for c in convs])
        return [
            self._out(
                c,
                me,
                others[c.user_b if c.user_a == me.id else c.user_a],
                lasts.get(c.id),
            )
            for c in convs
            if (c.user_b if c.user_a == me.id else c.user_a) in others
        ]

    async def open(self, me: User, conv_id: uuid.UUID) -> ConversationDetail:
        conv = await self.repo.get(conv_id)
        if conv is None:
            raise NotFound("Conversation not found.")
        side = self._side(conv, me)
        if side == "a":
            conv.a_read_at = utcnow()
        else:
            conv.b_read_at = utcnow()
        await self.session.commit()
        other_id = conv.user_b if side == "a" else conv.user_a
        other = (await people(self.session, {other_id}))[other_id]
        msgs = await self.repo.messages(conv.id)
        base = self._out(conv, me, other, msgs[-1] if msgs else None)
        return ConversationDetail(
            **base.model_dump(), messages=[MessageOut.model_validate(m) for m in msgs]
        )

    async def start(
        self, me: User, target_id: uuid.UUID, body: str
    ) -> ConversationDetail:
        if target_id == me.id:
            raise BadRequest("You can't message yourself.")
        target = await self.users.get(target_id)
        if target is None or target.status != AccountStatus.ACTIVE:
            raise NotFound("This member is not available.")
        conv = await self.repo.between(me.id, target.id)
        if conv is None:
            if not await may_start_conversation(self.session, me, target):
                raise Forbidden(
                    "Only companies and clients can start a conversation. You can reply when they message you."
                )
            lo, hi = sorted([me.id, target.id])
            conv = Conversation(
                user_a=lo, user_b=hi, started_by=me.id, last_message_at=utcnow()
            )
            self.session.add(conv)
            await self.session.flush()
        return await self.send(me, conv.id, body, conv=conv)

    async def send(
        self, me: User, conv_id: uuid.UUID, body: str, conv: Conversation | None = None
    ) -> ConversationDetail:
        conv = conv or await self.repo.get(conv_id)
        if conv is None:
            raise NotFound("Conversation not found.")
        side = self._side(conv, me)
        if conv.blocked_by is not None:
            raise Forbidden("This conversation is blocked.")
        other_id = conv.user_b if side == "a" else conv.user_a
        other = await self.users.get(other_id)
        if other is None or other.status in BLOCKED_STATUSES:
            raise Forbidden("This member can't receive messages.")
        now = utcnow()
        self.session.add(Message(conversation_id=conv.id, sender_id=me.id, body=body))
        conv.last_message_at = now
        if side == "a":
            conv.a_read_at = now
        else:
            conv.b_read_at = now
        add_notification(
            self.session,
            other_id,
            "message",
            f"New message from {me.full_name}",
            body[:140],
            f"/dashboard/messages?c={conv.id}",
        )
        await self.session.commit()
        return await self.open(me, conv.id)

    async def set_block(
        self, me: User, conv_id: uuid.UUID, block: bool
    ) -> ConversationDetail:
        conv = await self.repo.get(conv_id)
        if conv is None:
            raise NotFound("Conversation not found.")
        self._side(conv, me)
        if block:
            conv.blocked_by = conv.blocked_by or me.id
        elif conv.blocked_by == me.id:
            conv.blocked_by = None
        await self.session.commit()
        return await self.open(me, conv.id)

    async def report(
        self, me: User, conv_id: uuid.UUID, data: ConversationReportIn
    ) -> None:
        conv = await self.repo.get(conv_id)
        if conv is None:
            raise NotFound("Conversation not found.")
        self._side(conv, me)
        self.session.add(
            ConversationReport(
                conversation_id=conv.id,
                reporter_id=me.id,
                reason=data.reason,
                details=data.details,
            )
        )
        await self.session.commit()

    # ---- admin (Reports permission) ----
    async def admin_reports(self, status: str | None) -> list[ConversationReportOut]:
        reports = list(await self.repo.reports(status))
        convs = {
            r.conversation_id: await self.repo.get(r.conversation_id) for r in reports
        }
        ids: set[uuid.UUID] = set()
        for c in convs.values():
            if c:
                ids |= {c.user_a, c.user_b}
        users = await people(self.session, ids)
        out = []
        for r in reports:
            c = convs.get(r.conversation_id)
            if c is None:
                continue
            other_id = c.user_b if c.user_a == r.reporter_id else c.user_a
            if r.reporter_id not in users or other_id not in users:
                continue
            msgs = await self.repo.messages(c.id, limit=50)
            out.append(
                ConversationReportOut(
                    id=r.id,
                    conversation_id=c.id,
                    reporter=person_ref(users[r.reporter_id]),
                    other=person_ref(users[other_id]),
                    reason=r.reason,
                    details=r.details,
                    status=r.status,
                    created_at=r.created_at,
                    messages=[MessageOut.model_validate(m) for m in msgs],
                )
            )
        return out

    async def admin_act(
        self, admin: User, report_id: uuid.UUID, data: ConversationReportActionIn
    ) -> None:
        report = await self.session.get(ConversationReport, report_id)
        if report is None:
            raise NotFound("Report not found.")
        report.status = data.status
        summary = f"Marked a conversation report as {data.status.replace('_', ' ')}"
        if data.suspend_user_id:
            user = await self.users.get(data.suspend_user_id)
            conv = await self.repo.get(report.conversation_id)
            if (
                user is None
                or conv is None
                or user.id not in (conv.user_a, conv.user_b)
                or user.role.value == "admin"
            ):
                raise BadRequest("This member is not part of the conversation.")
            user.status = AccountStatus.SUSPENDED
            summary += f" and suspended {user.full_name}"
        log_action(
            self.session,
            admin,
            "conversation_report",
            "conversation_report",
            report.id,
            summary,
        )
        await self.session.commit()
