import uuid
from collections.abc import Sequence
from datetime import datetime

from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Conversation, ConversationReport, Message, Notification


class NotificationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def latest(
        self, user_id: uuid.UUID, limit: int = 30
    ) -> Sequence[Notification]:
        stmt = (
            select(Notification)
            .where(Notification.user_id == user_id)
            .order_by(Notification.created_at.desc())
            .limit(limit)
        )
        return (await self.session.execute(stmt)).scalars().all()

    async def unread_count(self, user_id: uuid.UUID) -> int:
        stmt = select(func.count()).where(
            Notification.user_id == user_id, Notification.read_at.is_(None)
        )
        return int((await self.session.execute(stmt)).scalar_one())

    async def mark_read(
        self, user_id: uuid.UUID, at: datetime, ids: list[uuid.UUID] | None
    ) -> None:
        stmt = update(Notification).where(
            Notification.user_id == user_id, Notification.read_at.is_(None)
        )
        if ids:
            stmt = stmt.where(Notification.id.in_(ids))
        await self.session.execute(stmt.values(read_at=at))


class ConversationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get(self, conv_id: uuid.UUID) -> Conversation | None:
        return await self.session.get(Conversation, conv_id)

    async def between(self, a: uuid.UUID, b: uuid.UUID) -> Conversation | None:
        lo, hi = sorted([a, b])
        stmt = select(Conversation).where(
            Conversation.user_a == lo, Conversation.user_b == hi
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def inbox(
        self, user_id: uuid.UUID, limit: int = 50
    ) -> Sequence[Conversation]:
        stmt = (
            select(Conversation)
            .where(or_(Conversation.user_a == user_id, Conversation.user_b == user_id))
            .order_by(Conversation.last_message_at.desc())
            .limit(limit)
        )
        return (await self.session.execute(stmt)).scalars().all()

    async def last_messages(
        self, conv_ids: list[uuid.UUID]
    ) -> dict[uuid.UUID, Message]:
        if not conv_ids:
            return {}
        stmt = (
            select(Message)
            .where(Message.conversation_id.in_(conv_ids))
            .distinct(Message.conversation_id)
            .order_by(Message.conversation_id, Message.created_at.desc())
        )
        return {
            m.conversation_id: m
            for m in (await self.session.execute(stmt)).scalars().all()
        }

    async def messages(self, conv_id: uuid.UUID, limit: int = 200) -> list[Message]:
        stmt = (
            select(Message)
            .where(Message.conversation_id == conv_id)
            .order_by(Message.created_at.desc())
            .limit(limit)
        )
        return list(reversed((await self.session.execute(stmt)).scalars().all()))

    async def unread_conversations(self, user_id: uuid.UUID) -> int:
        stmt = select(func.count()).where(
            or_(
                (Conversation.user_a == user_id)
                & or_(
                    Conversation.a_read_at.is_(None),
                    Conversation.a_read_at < Conversation.last_message_at,
                ),
                (Conversation.user_b == user_id)
                & or_(
                    Conversation.b_read_at.is_(None),
                    Conversation.b_read_at < Conversation.last_message_at,
                ),
            )
        )
        return int((await self.session.execute(stmt)).scalar_one())

    async def reports(
        self, status: str | None, limit: int = 50
    ) -> Sequence[ConversationReport]:
        stmt = (
            select(ConversationReport)
            .order_by(ConversationReport.created_at.desc())
            .limit(limit)
        )
        if status:
            stmt = stmt.where(ConversationReport.status == status)
        return (await self.session.execute(stmt)).scalars().all()

    async def open_report_count(self) -> int:
        stmt = select(func.count()).where(ConversationReport.status == "open")
        return int((await self.session.execute(stmt)).scalar_one())
