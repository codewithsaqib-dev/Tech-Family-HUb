import logging
import uuid
from dataclasses import dataclass, field
from datetime import timedelta

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import utcnow
from app.core.config import settings
from app.core.errors import BadRequest, Conflict, Forbidden, Unauthorized
from app.core.security import (
    create_access_token,
    create_token,
    decode_token_payload,
    hash_password,
    hash_refresh_token,
    needs_rehash,
    new_refresh_token,
    password_fingerprint,
    verify_password,
)
from app.core import twofactor
from app.models import Profile, RefreshToken, User
from app.models.enums import BLOCKED_STATUSES, VERIFIED_ROLES, AccountStatus, Role
from app.repositories.token_repo import TokenRepository
from app.repositories.user_repo import UserRepository
from app.schemas.auth import LoginIn, RegisterIn
from app.services.notify import add_notification

logger = logging.getLogger("app.auth")


@dataclass(frozen=True)
class IssuedTokens:
    access: str
    refresh: str


@dataclass(frozen=True)
class ClientInfo:
    """#49 shown in "Active sessions" (device and network the login came from)."""

    user_agent: str | None = None
    ip: str | None = None


@dataclass
class LoginResult:
    user: User
    tokens: IssuedTokens | None = None
    # #48 set instead of tokens when the account needs its 6-digit code.
    ticket: str | None = None
    extra: dict[str, object] = field(default_factory=dict)


TICKET_MINUTES = 5


class AuthService:
    def __init__(self, session: AsyncSession, client: ClientInfo | None = None) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.tokens = TokenRepository(session)
        self.client = client or ClientInfo()

    async def register(self, data: RegisterIn) -> tuple[User, IssuedTokens]:
        if await self.users.email_exists(data.email):
            raise Conflict("An account with this email already exists.")

        status = (
            AccountStatus.PENDING_VERIFICATION
            if data.role in VERIFIED_ROLES
            else AccountStatus.ACTIVE
        )
        user = User(
            email=data.email,
            password_hash=hash_password(data.password),
            full_name=data.full_name,
            role=data.role,
            status=status,
            last_login_at=utcnow(),
        )
        if data.ref:
            from app.services.community_service import resolve_invite

            user.referred_by = await resolve_invite(self.session, data.ref)
        p = data.profile.model_dump(mode="json")
        profile = Profile(**p)
        self.users.add(user, profile)
        try:
            await self.session.flush()
        except IntegrityError as exc:  # two sign-ups racing for the same email
            await self.session.rollback()
            raise Conflict("An account with this email already exists.") from exc

        tokens = self._issue(user)
        await self.session.commit()
        return user, tokens

    async def login(self, data: LoginIn) -> tuple[User, IssuedTokens]:
        user = await self.users.get_by_email(data.email)
        if (
            not verify_password(data.password, user.password_hash if user else None)
            or user is None
        ):
            raise Unauthorized("Incorrect email or password.")
        if user.status == AccountStatus.SUSPENDED:
            raise Forbidden(
                "This account has been suspended. Contact us if you think this is a mistake."
            )
        if user.status in BLOCKED_STATUSES:
            raise Forbidden(
                "This account has been disabled. Contact us if you think this is a mistake."
            )

        if needs_rehash(user.password_hash):
            user.password_hash = hash_password(data.password)
        return await self.finish_login(user)

    async def finish_login(self, user: User) -> LoginResult:
        """Issue a session, or a short ticket when the account has two-factor login on (#48)."""
        if user.two_factor_enabled:
            await self.session.commit()
            return LoginResult(user=user, ticket=self._ticket(user))
        user.last_login_at = utcnow()
        tokens = self._issue(user)
        await self.session.commit()
        return LoginResult(user=user, tokens=tokens)

    def _ticket(self, user: User) -> str:
        return create_token(
            user.id,
            "2fa",
            TICKET_MINUTES,
            {"pwh": password_fingerprint(user.password_hash)},
        )

    async def login_second_step(self, ticket: str, code: str) -> LoginResult:
        payload = decode_token_payload(ticket, "2fa")
        if payload is None:
            raise Unauthorized("This login step has expired. Please log in again.")
        user = await self.users.get(uuid.UUID(str(payload["sub"])))
        if (
            user is None
            or user.status in BLOCKED_STATUSES
            or not user.two_factor_enabled
        ):
            raise Unauthorized("Please log in again.")
        if payload.get("pwh") != password_fingerprint(user.password_hash):
            raise Unauthorized("Please log in again.")
        if not self._check_code(user, code):
            raise BadRequest(
                "That code is not correct. Check the time on your phone and try again."
            )
        user.last_login_at = utcnow()
        tokens = self._issue(user)
        await self.session.commit()
        return LoginResult(user=user, tokens=tokens)

    def _check_code(self, user: User, code: str) -> bool:
        """A 6-digit app code, or one of the one-time recovery codes."""
        secret = twofactor.decrypt(user.totp_secret) if user.totp_secret else None
        if secret:
            step = twofactor.verify(secret, code, user.totp_last_step)
            if step is not None:
                user.totp_last_step = step
                return True
        h = twofactor.hash_code(code)
        if h in user.recovery_codes:
            user.recovery_codes = [c for c in user.recovery_codes if c != h]
            return True
        return False

    # ---------------- #48 two-factor setup
    async def two_factor_setup(self, user: User) -> dict[str, str]:
        if user.two_factor_enabled:
            raise BadRequest("Two-factor login is already on.")
        secret = twofactor.new_secret()
        user.totp_pending = twofactor.encrypt(secret)
        await self.session.commit()
        return {"secret": secret, "uri": twofactor.setup_uri(secret, user.email)}

    async def two_factor_enable(self, user: User, code: str) -> list[str]:
        secret = twofactor.decrypt(user.totp_pending) if user.totp_pending else None
        if not secret:
            raise BadRequest("Start the setup again.")
        step = twofactor.verify(secret, code, None)
        if step is None:
            raise BadRequest(
                "That code is not correct. Check the time on your phone and try again."
            )
        plain, hashes = twofactor.new_recovery_codes()
        user.totp_secret, user.totp_pending, user.totp_last_step = (
            user.totp_pending,
            None,
            step,
        )
        user.totp_enabled_at, user.recovery_codes = utcnow(), hashes
        await self.session.commit()
        return plain

    async def two_factor_disable(self, user: User, password: str, code: str) -> None:
        if user.two_factor_required:
            raise Forbidden("Admin and company accounts must keep two-factor login on.")
        if user.has_password and not verify_password(password, user.password_hash):
            raise BadRequest("Your password is not correct.")
        if not self._check_code(user, code):
            raise BadRequest("That code is not correct.")
        user.totp_secret = user.totp_pending = None
        user.totp_enabled_at, user.totp_last_step, user.recovery_codes = None, None, []
        await self.session.commit()

    async def new_recovery_codes(self, user: User, code: str) -> list[str]:
        if not user.two_factor_enabled:
            raise BadRequest("Two-factor login is off.")
        if not self._check_code(user, code):
            raise BadRequest("That code is not correct.")
        plain, hashes = twofactor.new_recovery_codes()
        user.recovery_codes = hashes
        await self.session.commit()
        return plain

    # ---------------- #49 active sessions
    async def sessions(
        self, user: User, raw_refresh: str | None
    ) -> list[dict[str, object]]:
        now = utcnow()
        rows = (
            (
                await self.session.execute(
                    select(RefreshToken)
                    .where(
                        RefreshToken.user_id == user.id,
                        RefreshToken.revoked_at.is_(None),
                        RefreshToken.expires_at > now,
                    )
                    .order_by(RefreshToken.created_at.desc())
                )
            )
            .scalars()
            .all()
        )
        current = (
            await self.tokens.get_by_hash(hash_refresh_token(raw_refresh))
            if raw_refresh
            else None
        )
        out: dict[uuid.UUID, dict[str, object]] = {}
        for t in rows:
            sid = t.session_id or t.id
            if sid in out:
                continue
            out[sid] = {
                "id": str(sid),
                "user_agent": t.user_agent,
                "ip": _mask_ip(t.ip),
                "started_at": t.session_started_at or t.created_at,
                "last_active_at": t.created_at,
                "current": bool(current and (current.session_id or current.id) == sid),
            }
        return list(out.values())

    async def end_session(self, user: User, session_id: uuid.UUID) -> None:
        # Deleted (not just revoked), so the old device gets a plain "please log in" instead of
        # tripping the stolen-token check that would end every session.
        await self.session.execute(
            delete(RefreshToken).where(RefreshToken.user_id == user.id, RefreshToken.session_id == session_id)
        )
        await self.session.commit()

    async def end_other_sessions(self, user: User, raw_refresh: str | None) -> None:
        current = await self.tokens.get_by_hash(hash_refresh_token(raw_refresh)) if raw_refresh else None
        keep = (current.session_id or current.id) if current and current.user_id == user.id else None
        stmt = delete(RefreshToken).where(RefreshToken.user_id == user.id)
        if keep:
            stmt = stmt.where(RefreshToken.session_id != keep)
        await self.session.execute(stmt)
        await self.session.commit()

    async def refresh(self, raw_token: str | None) -> tuple[User, IssuedTokens]:
        if not raw_token:
            raise Unauthorized("Session expired. Please log in again.")
        stored = await self.tokens.get_by_hash(hash_refresh_token(raw_token))
        if stored is None:
            raise Unauthorized("Session expired. Please log in again.")

        if stored.revoked_at is not None:
            # A rotated token was used again: likely stolen. End every session of this user.
            logger.warning("Refresh token reuse detected for user %s", stored.user_id)
            await self.tokens.revoke_all_for_user(stored.user_id)
            await self.session.commit()
            raise Unauthorized("Session expired. Please log in again.")

        if stored.expires_at <= utcnow():
            raise Unauthorized("Session expired. Please log in again.")

        user = await self.users.get(stored.user_id)
        if user is None or user.status in BLOCKED_STATUSES:
            await self.tokens.revoke(stored)
            await self.session.commit()
            raise Unauthorized("Session expired. Please log in again.")

        await self.tokens.revoke(stored)
        tokens = self._issue(
            user,
            stored.session_id or stored.id,
            stored.session_started_at or stored.created_at,
        )
        await self.session.commit()
        return user, tokens

    async def logout(self, raw_token: str | None) -> None:
        if not raw_token:
            return
        stored = await self.tokens.get_by_hash(hash_refresh_token(raw_token))
        if stored and stored.revoked_at is None:
            await self.tokens.revoke(stored)
            await self.session.commit()

    async def forgot_password(self, email: str) -> None:
        """Stub until email sending exists: logs a signed reset link. Same response whether or not the
        account exists, so the endpoint cannot be used to discover members."""
        user = await self.users.get_by_email(email)
        if user is None or user.status in BLOCKED_STATUSES:
            logger.info("Password reset requested for unknown or disabled email")
            return
        token = create_token(
            user.id,
            "reset",
            settings.PASSWORD_RESET_MINUTES,
            {"pwh": password_fingerprint(user.password_hash)},
        )
        link = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={token}"
        logger.info("Password reset link for %s: %s", user.email, link)

    async def reset_password(self, token: str, new_password: str) -> None:
        """#29: set a new password from the emailed link. The link works once: it carries a fingerprint
        of the old password hash. Every session is ended afterwards."""
        invalid = BadRequest(
            "This reset link is invalid or has expired. Please request a new one."
        )
        payload = decode_token_payload(token, "reset")
        if payload is None:
            raise invalid
        user = await self.users.get(uuid.UUID(str(payload["sub"])))
        if user is None or user.status in BLOCKED_STATUSES:
            raise invalid
        if payload.get("pwh") != password_fingerprint(user.password_hash):
            raise invalid
        user.password_hash = hash_password(new_password)
        await self.tokens.revoke_all_for_user(user.id)
        await self.session.commit()

    async def change_password(self, user: User, current: str, new: str) -> IssuedTokens:
        """#28: needs the current password. Ends every other session and returns fresh tokens for this one."""
        if user.has_password and not verify_password(current, user.password_hash):
            raise BadRequest("Your current password is not correct.")
        if user.has_password and verify_password(new, user.password_hash):
            raise BadRequest("Choose a password different from your current one.")
        user.password_hash = hash_password(new)
        user.has_password = True
        await self.tokens.revoke_all_for_user(user.id)
        tokens = self._issue(user)
        await self.session.commit()
        return tokens

    async def change_email(self, user: User, new_email: str, password: str) -> IssuedTokens:
        """Fix List 2 #4: change the login email. Needs the current password; every other device is logged out.
        When email sending is switched on, a confirmation link to the new address is added before the switch
        (see docs/PHASE-4-UPDATE.md); until then the password check protects it."""
        if not user.has_password:
            raise BadRequest("Set a password first (Change password, below), then change your email.")
        if not verify_password(password, user.password_hash):
            raise BadRequest("Your password is not correct.")
        new_email = new_email.strip().lower()
        if new_email == user.email.lower():
            raise BadRequest("This is already your email address.")
        if await self.users.get_by_email(new_email) is not None:
            raise Conflict("An account with this email already exists.")
        old = user.email
        user.email = new_email
        user.email_verified_at = None
        await self.tokens.revoke_all_for_user(user.id)
        tokens = self._issue(user)
        add_notification(
            self.session, user.id, "email_changed", "Your login email was changed",
            f"From {old} to {new_email}. If this was not you, contact us at once.", "/dashboard/settings",
        )
        try:
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise Conflict("An account with this email already exists.") from exc
        logger.info("Account %s changed its login email", user.id)
        return tokens

    async def delete_account(self, user: User, password: str) -> None:
        """#28: deletes the account and everything that belongs to it (profile, posts, saved jobs, reports)."""
        if user.role == Role.ADMIN:
            raise Forbidden("Admin accounts cannot be deleted from here.")
        if user.has_password and not verify_password(password, user.password_hash):
            raise BadRequest("Your password is not correct.")
        user_id = user.id
        await self.session.execute(delete(User).where(User.id == user_id))
        await self.session.commit()
        logger.info("Account %s deleted by its owner", user_id)

    def _issue(
        self, user: User, session_id: uuid.UUID | None = None, started: object = None
    ) -> IssuedTokens:
        raw, token_hash = new_refresh_token()
        token = self.tokens.add(
            user.id, token_hash, utcnow() + timedelta(days=settings.REFRESH_TOKEN_DAYS)
        )
        token.session_id = session_id or uuid.uuid4()
        token.session_started_at = started or utcnow()  # type: ignore[assignment]
        token.user_agent = (self.client.user_agent or "")[:300] or None
        token.ip = (self.client.ip or "")[:45] or None
        return IssuedTokens(access=create_access_token(user.id, user.role), refresh=raw)


def _mask_ip(ip: str | None) -> str | None:
    """Show only part of the address (enough to recognise a network, not to locate a person)."""
    if not ip or ip == "unknown":
        return None
    if "." in ip:
        parts = ip.split(".")
        return ".".join(parts[:2] + ["x", "x"]) if len(parts) == 4 else ip
    return ":".join(ip.split(":")[:3]) + ":…"
