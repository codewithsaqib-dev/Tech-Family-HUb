"""#108: one line per admin action. Called by services right before their commit, so the log entry
and the change are saved together (or not at all)."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import AdminAction, User


def log_action(
    session: AsyncSession,
    admin: User,
    action: str,
    target_type: str,
    target_id: uuid.UUID | None,
    summary: str,
) -> None:
    session.add(
        AdminAction(
            admin_id=admin.id,
            admin_name=admin.full_name,
            action=action,
            target_type=target_type,
            target_id=target_id,
            summary=summary[:300],
        )
    )
