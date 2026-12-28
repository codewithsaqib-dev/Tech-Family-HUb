from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

from app.core.config import settings


def utcnow() -> datetime:
    """Timezone-aware current time in UTC. Every stored timestamp is UTC."""
    return datetime.now(UTC)


def today_local() -> date:
    """Today's date in the community's time zone (deadlines are local calendar days)."""
    return datetime.now(ZoneInfo(settings.TIMEZONE)).date()


# The community's time zone (months for leaderboards, reports).
LOCAL_TZ = ZoneInfo(settings.TIMEZONE)
