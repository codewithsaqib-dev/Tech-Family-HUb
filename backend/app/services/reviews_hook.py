"""#132 company reviews summary for the public company page (filled by the community module)."""

import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession


async def company_review_summary(session: AsyncSession, company_id: uuid.UUID) -> dict[str, Any]:
    try:
        from app.services.community_service import review_summary
    except ImportError:
        return {}
    return await review_summary(session, company_id)
