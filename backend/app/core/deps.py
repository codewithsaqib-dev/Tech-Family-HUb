from collections.abc import Callable, Coroutine
from typing import Annotated, Any

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.errors import Forbidden, Unauthorized
from app.core.security import decode_token
from app.models import User
from app.models.enums import BLOCKED_STATUSES, POSTER_ROLES, AdminPermission, Role
from app.repositories.user_repo import UserRepository

ACCESS_COOKIE = "access_token"
REFRESH_COOKIE = "refresh_token"
SESSION_COOKIE = "thf_session"

DB = Annotated[AsyncSession, Depends(get_session)]


def _token_from(request: Request) -> str | None:
    """httpOnly cookie for the browser; Bearer header for API clients and tests."""
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip() or None
    return request.cookies.get(ACCESS_COOKIE)


async def get_current_user_optional(request: Request, db: DB) -> User | None:
    token = _token_from(request)
    if not token:
        return None
    user_id = decode_token(token, "access")
    if user_id is None:
        return None
    user = await UserRepository(db).get(user_id)
    if user is None or user.status in BLOCKED_STATUSES:
        return None
    return user


# Pages a staff account may still use before turning on two-factor login (#48).
TWO_FACTOR_OPEN_PATHS = ("/api/v1/auth/", "/api/v1/users/me")


async def get_current_user(
    request: Request,
    user: Annotated[User | None, Depends(get_current_user_optional)],
) -> User:
    if user is None:
        raise Unauthorized("Please log in to continue.")
    if user.two_factor_required and not user.two_factor_enabled and not request.url.path.startswith(TWO_FACTOR_OPEN_PATHS):
        raise Forbidden("Please turn on two-factor login to keep this account safe.", code="two_factor_setup_required")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_current_user_optional)]


def require_role(*roles: Role) -> Callable[[User], Coroutine[Any, Any, User]]:
    allowed = frozenset(roles)

    async def _dependency(user: CurrentUser) -> User:
        if user.role not in allowed:
            raise Forbidden("You do not have access to this.")
        return user

    return _dependency


AdminUser = Annotated[User, Depends(require_role(Role.ADMIN))]
PosterUser = Annotated[User, Depends(require_role(*POSTER_ROLES))]


def require_permission(
    permission: str,
) -> Callable[[User], Coroutine[Any, Any, User]]:
    """An admin who has this permission: an exact action ("opportunities.approve") or an area ("opportunities",
    any action in it). The Super Admin has all of them. Fix List 2 #2."""

    async def _dependency(user: CurrentUser) -> User:
        if not user.can(permission):
            raise Forbidden("Your role does not allow this. Ask the Super Admin.")
        return user

    return _dependency


def ensure(user: User, permission: str) -> None:
    """The same check inside a route, when the action depends on the request body."""
    if not user.can(permission):
        raise Forbidden("Your role does not allow this. Ask the Super Admin.")


def Perm(permission: str) -> Any:  # noqa: N802 - reads like a type in route signatures
    """`admin: Perm("opportunities.approve")` in a route."""
    return Annotated[User, Depends(require_permission(permission))]


async def _super_admin(user: CurrentUser) -> User:
    if user.role != Role.ADMIN or not user.is_super_admin:
        raise Forbidden("Only the Super Admin can do this.")
    return user


SuperAdmin = Annotated[User, Depends(_super_admin)]
# Area access ("may open this area"); routes that change something use an exact permission (Perm / ensure).
OpportunitiesAdmin = Annotated[User, Depends(require_permission(AdminPermission.OPPORTUNITIES))]
CompaniesAdmin = Annotated[User, Depends(require_permission(AdminPermission.COMPANIES))]
MembersAdmin = Annotated[User, Depends(require_permission(AdminPermission.MEMBERS))]
ExportAdmin = Annotated[User, Depends(require_permission("members.export"))]
ReportsAdmin = Annotated[User, Depends(require_permission(AdminPermission.REPORTS))]
MessagesAdmin = Annotated[User, Depends(require_permission(AdminPermission.MESSAGES))]
AnnouncementsAdmin = Annotated[User, Depends(require_permission("announcements.manage"))]
CommunityAdmin = Annotated[User, Depends(require_permission(AdminPermission.COMMUNITY))]
EventsAdmin = Annotated[User, Depends(require_permission(AdminPermission.EVENTS))]
ContentAdmin = Annotated[User, Depends(require_permission(AdminPermission.CONTENT))]


# ---- Fix List 2 #17: a company's own team ----
def require_company_permission(permission: str) -> Callable[[User], Coroutine[Any, Any, User]]:
    """A company/client account that may do this. The company owner (and clients) may do everything; a team
    member only what their role (plus extra permissions) gives."""

    async def _dependency(user: CurrentUser) -> User:
        if user.role not in POSTER_ROLES:
            raise Forbidden("You do not have access to this.")
        if not user.company_can(permission):
            raise Forbidden("Your company role does not allow this. Ask the company owner.")
        return user

    return _dependency


def ensure_company(user: User, permission: str) -> None:
    if not user.company_can(permission):
        raise Forbidden("Your company role does not allow this. Ask the company owner.")


def CompanyPerm(permission: str) -> Any:  # noqa: N802
    return Annotated[User, Depends(require_company_permission(permission))]
