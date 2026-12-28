"""#124 Facebook page auto-post. Switched off until FACEBOOK_PAGE_ID and FACEBOOK_PAGE_TOKEN are set."""

import logging

from app.core.config import settings

log = logging.getLogger("app.facebook")
GRAPH = "https://graph.facebook.com/v19.0"


def enabled() -> bool:
    return bool(settings.FACEBOOK_PAGE_ID and settings.FACEBOOK_PAGE_TOKEN)


async def post_to_page(message: str, link: str | None = None) -> bool:
    """Posts to the page feed. Never raises: a failed post must not break approving a job."""
    if not enabled() or settings.ENVIRONMENT == "test":
        return False
    try:
        import httpx

        data = {"message": message, "access_token": settings.FACEBOOK_PAGE_TOKEN}
        if link:
            data["link"] = link
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.post(f"{GRAPH}/{settings.FACEBOOK_PAGE_ID}/feed", data=data)
        if r.status_code >= 400:
            log.warning("facebook post failed: %s %s", r.status_code, r.text[:300])
            return False
        return True
    except Exception:  # noqa: BLE001 - logged, never fatal
        log.exception("facebook post failed")
        return False
