"""#111 maintenance mode: while it is on, only admins (and logging in) reach the API."""

from fastapi import Request

from app.core.deps import DB, OptionalUser
from app.core.errors import AppError
from app.models.enums import Role

ALWAYS_OPEN = ("/auth/", "/site", "/health", "/users/me", "/public/")


class Maintenance(AppError):
    status_code = 503


async def maintenance_guard(request: Request, db: DB, viewer: OptionalUser) -> None:
    from app.services.content_service import maintenance_state

    state = await maintenance_state(db)
    if not state:
        return
    path = request.url.path.split("/api/v1", 1)[-1]
    if any(path.startswith(p) for p in ALWAYS_OPEN) or (viewer is not None and viewer.role == Role.ADMIN):
        return
    raise Maintenance(state.get("message") or "We are updating the site. Please check back soon.")
