from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, EmailStr, StringConstraints, field_validator, model_validator

from app.models.enums import MEMBER_ROLES, SIGNUP_ROLES, LookingFor, Role
from app.schemas.common import APIModel, Honeypot, Name
from app.schemas.user import ProfileIn, UserOut


def _strong_password(v: str) -> str:
    if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
        raise ValueError("Use letters and at least one number")
    return v


Password = Annotated[
    str,
    StringConstraints(min_length=8, max_length=128),
    AfterValidator(_strong_password),
]
Email = Annotated[
    EmailStr, StringConstraints(strip_whitespace=True, to_lower=True, max_length=254)
]


def _signup_profile(role: Role, profile: ProfileIn) -> ProfileIn:
    """Fix List 2 #15: every sign-up form asks for a WhatsApp number AND a phone number (both required).
    Members choose their level and what they are looking for; companies and clients don't give a level
    (each job has its own), and companies aren't asked "I'm looking for" (they are there to hire)."""
    if not profile.whatsapp:
        raise ValueError("WhatsApp number is required")
    if not profile.phone:
        raise ValueError("Phone number is required")
    if role in MEMBER_ROLES:
        if profile.level is None:
            raise ValueError("Choose your experience level")
        if not profile.looking_for:
            raise ValueError("Choose at least one thing you are looking for")
    else:
        profile.level = None
        if role == Role.COMPANY:
            profile.looking_for = [LookingFor.HIRING]
        elif not profile.looking_for:
            raise ValueError("Choose at least one thing you are looking for")
    return profile


class RegisterIn(APIModel):
    full_name: Name
    email: Email
    password: Password
    role: Role
    profile: ProfileIn
    website: Honeypot = ""
    # #45 invite link code (?ref=...), optional.
    ref: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=40)] = None

    @field_validator("email")
    @classmethod
    def _lower(cls, v: str) -> str:
        return v.lower()

    @field_validator("role")
    @classmethod
    def _signup_role(cls, v: Role) -> Role:
        if v not in SIGNUP_ROLES:
            raise ValueError("Choose a valid role")
        return v

    @model_validator(mode="after")
    def _by_role(self) -> "RegisterIn":
        _signup_profile(self.role, self.profile)
        return self


class LoginIn(APIModel):
    email: Email
    password: Annotated[str, StringConstraints(min_length=1, max_length=128)]

    @field_validator("email")
    @classmethod
    def _lower(cls, v: str) -> str:
        return v.lower()


class ForgotPasswordIn(APIModel):
    email: Email
    website: Honeypot = ""

    @field_validator("email")
    @classmethod
    def _lower(cls, v: str) -> str:
        return v.lower()


class AuthOut(APIModel):
    user: UserOut


class LoginOut(APIModel):
    """Either the logged-in user, or a ticket for the two-factor step (#48)."""

    user: UserOut | None = None
    ticket: str | None = None


Code = Annotated[str, StringConstraints(strip_whitespace=True, min_length=6, max_length=20)]


class TwoFactorLoginIn(APIModel):
    ticket: Annotated[str, StringConstraints(min_length=20, max_length=2000)]
    code: Code


class CodeIn(APIModel):
    code: Code


class TwoFactorDisableIn(APIModel):
    password: Annotated[str, StringConstraints(max_length=128)] = ""
    code: Code


class TwoFactorSetupOut(APIModel):
    secret: str
    uri: str


class RecoveryCodesOut(APIModel):
    recovery_codes: list[str]


class SessionOut(APIModel):
    id: str
    user_agent: str | None
    ip: str | None
    started_at: datetime
    last_active_at: datetime
    current: bool


class OAuthSignupOut(APIModel):
    email: str
    full_name: str
    provider: str


class OAuthCompleteIn(APIModel):
    """#41 first Google/LinkedIn login: choose a role and fill the same short form (no password)."""

    token: Annotated[str, StringConstraints(min_length=20, max_length=3000)]
    full_name: Name
    role: Role
    profile: ProfileIn
    website: Honeypot = ""
    ref: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=40)] = None

    @field_validator("role")
    @classmethod
    def _signup_role(cls, v: Role) -> Role:
        if v not in SIGNUP_ROLES:
            raise ValueError("Choose a valid role")
        return v

    @model_validator(mode="after")
    def _by_role(self) -> "OAuthCompleteIn":
        _signup_profile(self.role, self.profile)
        return self


class ResetPasswordIn(APIModel):
    token: Annotated[str, StringConstraints(min_length=20, max_length=2000)]
    password: Password


class ChangePasswordIn(APIModel):
    # Empty for accounts made with Google/LinkedIn that have no password yet.
    current_password: Annotated[str, StringConstraints(max_length=128)] = ""
    new_password: Password


class DeleteAccountIn(APIModel):
    password: Annotated[str, StringConstraints(max_length=128)] = ""
    confirm: Literal["DELETE"]


class ChangeEmailIn(APIModel):
    """Fix List 2 #4: change the login email. Needs the current password."""

    new_email: Email
    password: Annotated[str, StringConstraints(max_length=128)] = ""

    @field_validator("new_email")
    @classmethod
    def _lower(cls, v: str) -> str:
        return v.lower()
