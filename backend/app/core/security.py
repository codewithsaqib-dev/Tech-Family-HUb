"""Password hashing (argon2id) and token helpers (JWT access tokens, opaque refresh tokens)."""

import hashlib
import secrets
import uuid
from datetime import timedelta
from typing import Any, Literal

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from jose import JWTError, jwt

from app.core.clock import utcnow
from app.core.config import settings
from app.models.enums import Role

_hasher = PasswordHasher()  # argon2id with the library's recommended parameters

# Verified against when the email does not exist, so response time does not reveal accounts.
_DUMMY_HASH = _hasher.hash(secrets.token_urlsafe(16))

TokenType = Literal["access", "reset", "2fa", "oauth_signup", "oauth_state"]


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    try:
        return (
            _hasher.verify(password_hash or _DUMMY_HASH, password)
            and password_hash is not None
        )
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def needs_rehash(password_hash: str) -> bool:
    return _hasher.check_needs_rehash(password_hash)


def create_token(
    subject: uuid.UUID,
    token_type: TokenType,
    minutes: int,
    extra: dict[str, Any] | None = None,
) -> str:
    now = utcnow()
    payload: dict[str, Any] = {
        "sub": str(subject),
        "type": token_type,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=minutes)).timestamp()),
        "jti": secrets.token_hex(8),
        **(extra or {}),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_access_token(user_id: uuid.UUID, role: Role) -> str:
    return create_token(
        user_id, "access", settings.ACCESS_TOKEN_MINUTES, {"role": role.value}
    )


def decode_token(token: str, expected_type: TokenType) -> uuid.UUID | None:
    """Returns the user id, or None for any invalid, expired or wrong-type token."""
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.JWT_ALGORITHM]
        )
        if payload.get("type") != expected_type:
            return None
        return uuid.UUID(str(payload["sub"]))
    except (JWTError, KeyError, ValueError):
        return None


def decode_token_payload(token: str, expected_type: TokenType) -> dict[str, Any] | None:
    """Like decode_token, but returns the whole payload (for tokens that carry extra claims)."""
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.JWT_ALGORITHM]
        )
        if payload.get("type") != expected_type:
            return None
        uuid.UUID(str(payload["sub"]))
        return dict(payload)
    except (JWTError, KeyError, ValueError):
        return None


def password_fingerprint(password_hash: str) -> str:
    """Short hash of the stored password hash. A reset link carries it, so the link stops working
    as soon as the password changes (one use only)."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def new_refresh_token() -> tuple[str, str]:
    """Returns (raw token for the cookie, SHA-256 hash for the database)."""
    raw = secrets.token_urlsafe(48)
    return raw, hash_refresh_token(raw)


def hash_refresh_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()
