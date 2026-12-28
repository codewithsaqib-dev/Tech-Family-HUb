"""#34 notifications: one helper every module calls."""

import uuid
from collections.abc import Iterable

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Notification


def add_notification(
    session: AsyncSession,
    user_id: uuid.UUID,
    kind: str,
    title: str,
    body: str | None = None,
    link: str | None = None,
) -> None:
    """Adds a notification to the current transaction (the caller commits)."""
    session.add(
        Notification(
            user_id=user_id,
            kind=kind,
            title=title[:200],
            body=(body or None) and body[:500],
            link=link,
        )
    )


async def notify(
    session: AsyncSession,
    user_id: uuid.UUID,
    kind: str,
    title: str,
    body: str | None = None,
    link: str | None = None,
) -> None:
    """Adds a notification and commits."""
    add_notification(session, user_id, kind, title, body, link)
    await session.commit()


async def notify_many(
    session: AsyncSession,
    user_ids: Iterable[uuid.UUID],
    kind: str,
    title: str,
    body: str | None = None,
    link: str | None = None,
) -> None:
    for uid in set(user_ids):
        add_notification(session, uid, kind, title, body, link)
    await session.commit()
