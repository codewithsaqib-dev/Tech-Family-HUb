"""#51: extra sections of "Download my data" from other modules."""

from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User


async def extra_export(session: AsyncSession, user: User) -> dict[str, Any]:
    out: dict[str, Any] = {}
    try:
        from app.services.freelance_service import FreelanceService
    except ImportError:
        return out
    out["freelance"] = await FreelanceService(session).export(user)
    return out
