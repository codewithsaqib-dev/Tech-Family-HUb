"""#48 two-factor login helpers: TOTP (Google Authenticator, Microsoft Authenticator, Authy) and recovery codes."""

import base64
import hashlib
import secrets
import time

import pyotp
from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings

ISSUER = "Tech Family Hub"
STEP = 30


def _fernet() -> Fernet:
    key = hashlib.sha256(f"totp:{settings.SECRET_KEY}".encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt(secret: str) -> str:
    return _fernet().encrypt(secret.encode()).decode()


def decrypt(token: str) -> str | None:
    try:
        return _fernet().decrypt(token.encode()).decode()
    except InvalidToken:
        return None


def new_secret() -> str:
    return pyotp.random_base32()


def setup_uri(secret: str, email: str) -> str:
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name=ISSUER)


def verify(secret: str, code: str, last_step: int | None) -> int | None:
    """Returns the matched time step (allowing one step of clock drift), or None. A step at or before
    `last_step` is refused, so a code works only once."""
    code = "".join(ch for ch in code if ch.isdigit())
    if len(code) != 6:
        return None
    totp = pyotp.TOTP(secret)
    now = int(time.time()) // STEP
    for step in (now - 1, now, now + 1):
        if last_step is not None and step <= last_step:
            continue
        if secrets.compare_digest(totp.at(step * STEP), code):
            return step
    return None


def new_recovery_codes(n: int = 8) -> tuple[list[str], list[str]]:
    """Plain codes (shown once) and their hashes (stored)."""
    plain = [
        f"{secrets.token_hex(2)}-{secrets.token_hex(2)}-{secrets.token_hex(2)}"
        for _ in range(n)
    ]
    return plain, [hash_code(c) for c in plain]


def hash_code(code: str) -> str:
    return hashlib.sha256(code.strip().lower().encode()).hexdigest()
