"""#41 "Continue with Google / LinkedIn" (OpenID Connect, authorization-code flow).

The provider vouches for the email address. A matching existing account is logged in (and linked);
a new person still chooses a role and fills the short sign-up form, exactly like a normal sign-up.
"""

import hashlib
import logging
import secrets
import uuid
from typing import Any
from urllib.parse import urlencode

import httpx
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import utcnow
from app.core.config import settings
from app.core.errors import BadRequest, Conflict, NotFound
from app.core.security import create_token, decode_token_payload, hash_password
from app.models import OAuthAccount, Profile, User
from app.models.enums import BLOCKED_STATUSES, VERIFIED_ROLES, AccountStatus
from app.repositories.user_repo import UserRepository
from app.schemas.auth import OAuthCompleteIn
from app.services.auth_service import AuthService, ClientInfo, IssuedTokens, LoginResult

logger = logging.getLogger("app.oauth")

PROVIDERS: dict[str, dict[str, str]] = {
    "google": {
        "authorize": "https://accounts.google.com/o/oauth2/v2/auth",
        "token": "https://oauth2.googleapis.com/token",
        "userinfo": "https://openidconnect.googleapis.com/v1/userinfo",
        "scope": "openid email profile",
    },
    "linkedin": {
        "authorize": "https://www.linkedin.com/oauth/v2/authorization",
        "token": "https://www.linkedin.com/oauth/v2/accessToken",
        "userinfo": "https://api.linkedin.com/v2/userinfo",
        "scope": "openid profile email",
    },
}
STATE_MINUTES = 10
SIGNUP_MINUTES = 30


def _keys(provider: str) -> tuple[str, str]:
    if provider == "google":
        return settings.GOOGLE_CLIENT_ID, settings.GOOGLE_CLIENT_SECRET
    if provider == "linkedin":
        return settings.LINKEDIN_CLIENT_ID, settings.LINKEDIN_CLIENT_SECRET
    return "", ""


def enabled_providers() -> list[str]:
    return [p for p in PROVIDERS if all(_keys(p))]


def redirect_uri(provider: str) -> str:
    return (
        f"{settings.API_PUBLIC_URL.rstrip('/')}/api/v1/auth/oauth/{provider}/callback"
    )


def safe_next(path: str | None) -> str | None:
    if (
        path
        and path.startswith("/")
        and not path.startswith("//")
        and "\\" not in path
        and len(path) < 300
    ):
        return path
    return None


def state_digest(state_cookie: str) -> str:
    return hashlib.sha256(state_cookie.encode()).hexdigest()[:40]


def start(provider: str, next_path: str | None) -> tuple[str, str]:
    """Returns (provider URL to send the browser to, value for the short-lived state cookie)."""
    if provider not in enabled_providers():
        raise NotFound("This sign-in option is not set up yet.")
    client_id, _ = _keys(provider)
    cookie = create_token(
        uuid.uuid4(),
        "oauth_state",
        STATE_MINUTES,
        {"p": provider, "next": safe_next(next_path) or "", "n": secrets.token_hex(8)},
    )
    params = {
        "response_type": "code",
        "client_id": client_id,
        "redirect_uri": redirect_uri(provider),
        "scope": PROVIDERS[provider]["scope"],
        "state": state_digest(cookie),
    }
    if provider == "google":
        params["prompt"] = "select_account"
    return f"{PROVIDERS[provider]['authorize']}?{urlencode(params)}", cookie


async def fetch_identity(provider: str, code: str) -> dict[str, Any]:
    """Swap the code for a token, then read who this is. Raises BadRequest on any failure."""
    client_id, client_secret = _keys(provider)
    cfg = PROVIDERS[provider]
    try:
        async with httpx.AsyncClient(timeout=10) as http:
            tok = await http.post(
                cfg["token"],
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "redirect_uri": redirect_uri(provider),
                    "client_id": client_id,
                    "client_secret": client_secret,
                },
                headers={"Accept": "application/json"},
            )
            tok.raise_for_status()
            access = tok.json().get("access_token")
            if not access:
                raise BadRequest("Sign-in was not completed.")
            info = await http.get(
                cfg["userinfo"], headers={"Authorization": f"Bearer {access}"}
            )
            info.raise_for_status()
            data: dict[str, Any] = info.json()
    except httpx.HTTPError as exc:
        logger.warning("OAuth %s exchange failed: %s", provider, exc)
        raise BadRequest("Sign-in was not completed. Please try again.") from exc
    email = str(data.get("email") or "").strip().lower()
    verified = data.get("email_verified")
    if not email or not data.get("sub") or verified in (False, "false"):
        raise BadRequest("Your account did not share a verified email address.")
    name = str(
        data.get("name")
        or " ".join(x for x in (data.get("given_name"), data.get("family_name")) if x)
        or email.split("@")[0]
    )
    return {"sub": str(data["sub"]), "email": email, "name": name[:100]}


class OAuthService:
    def __init__(self, session: AsyncSession, client: ClientInfo | None = None) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.auth = AuthService(session, client)

    async def sign_in(self, provider: str, ident: dict[str, Any]) -> LoginResult | str:
        """Logs in an existing (or email-matching) account, or returns a sign-up token for a new person."""
        link = (
            await self.session.execute(
                select(OAuthAccount).where(
                    OAuthAccount.provider == provider,
                    OAuthAccount.subject == ident["sub"],
                )
            )
        ).scalar_one_or_none()
        user = (
            await self.users.get(link.user_id)
            if link
            else await self.users.get_by_email(ident["email"])
        )
        if user is None:
            return create_token(
                uuid.uuid4(),
                "oauth_signup",
                SIGNUP_MINUTES,
                {
                    "email": ident["email"],
                    "name": ident["name"],
                    "p": provider,
                    "s": ident["sub"],
                },
            )
        if user.status in BLOCKED_STATUSES or user.status == AccountStatus.SUSPENDED:
            raise BadRequest(
                "This account cannot log in. Contact us if you think this is a mistake."
            )
        if link is None:
            self.session.add(
                OAuthAccount(
                    user_id=user.id,
                    provider=provider,
                    subject=ident["sub"],
                    email=ident["email"],
                )
            )
        if user.email_verified_at is None:
            user.email_verified_at = utcnow()
        return await self.auth.finish_login(user)

    @staticmethod
    def read_signup(token: str) -> dict[str, Any]:
        payload = decode_token_payload(token, "oauth_signup")
        if payload is None:
            raise BadRequest(
                "This sign-up link has expired. Please press Continue with Google/LinkedIn again."
            )
        return payload

    async def complete(self, data: OAuthCompleteIn) -> tuple[User, IssuedTokens]:
        payload = self.read_signup(data.token)
        email = str(payload["email"])
        if await self.users.email_exists(email):
            raise Conflict("An account with this email already exists. Please log in.")
        user = User(
            email=email,
            password_hash=hash_password(secrets.token_urlsafe(32)),
            has_password=False,
            full_name=data.full_name,
            role=data.role,
            status=AccountStatus.PENDING_VERIFICATION
            if data.role in VERIFIED_ROLES
            else AccountStatus.ACTIVE,
            last_login_at=utcnow(),
            email_verified_at=utcnow(),
        )
        if data.ref:
            from app.services.community_service import resolve_invite

            user.referred_by = await resolve_invite(self.session, data.ref)
        self.users.add(user, Profile(**data.profile.model_dump(mode="json")))
        try:
            await self.session.flush()
            self.session.add(
                OAuthAccount(
                    user_id=user.id,
                    provider=str(payload["p"]),
                    subject=str(payload["s"]),
                    email=email,
                )
            )
            await self.session.flush()
        except IntegrityError as exc:
            await self.session.rollback()
            raise Conflict(
                "An account with this email already exists. Please log in."
            ) from exc
        tokens = self.auth._issue(user)  # noqa: SLF001 - same login session as a normal sign-up
        await self.session.commit()
        return user, tokens
