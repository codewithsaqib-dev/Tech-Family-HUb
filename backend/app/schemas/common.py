import re
from typing import Annotated, Generic, TypeVar
from urllib.parse import urlparse

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
)

T = TypeVar("T")

PK_MOBILE_RE = re.compile(r"^(?:\+92|0092|0)3\d{2}[\s-]?\d{7}$")
PHONE_RE = re.compile(r"^\+?[\d\s-]{7,20}$")
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _empty_to_none(v: object) -> object:
    if isinstance(v, str) and v.strip() == "":
        return None
    return v


def _check_http_url(v: str) -> str:
    parsed = urlparse(v)
    if (
        parsed.scheme not in ("http", "https")
        or not parsed.netloc
        or "." not in parsed.netloc
    ):
        raise ValueError("Enter a full link starting with https://")
    return v


def _check_pk_mobile(v: str) -> str:
    if not PK_MOBILE_RE.match(v):
        raise ValueError("Use the format 03XX XXXXXXX")
    return v


def _check_phone(v: str) -> str:
    if not PHONE_RE.match(v):
        raise ValueError("Enter a valid phone number")
    return v


def _check_honeypot(v: str) -> str:
    if v:
        raise ValueError("Invalid submission.")
    return v


Trimmed = StringConstraints(strip_whitespace=True)

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)
]
HttpUrlStr = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=300),
    AfterValidator(_check_http_url),
]
OptionalUrl = Annotated[HttpUrlStr | None, BeforeValidator(_empty_to_none)]
OptionalPkMobile = Annotated[
    Annotated[
        str,
        StringConstraints(strip_whitespace=True, max_length=20),
        AfterValidator(_check_pk_mobile),
    ]
    | None,
    BeforeValidator(_empty_to_none),
]
OptionalPhone = Annotated[
    Annotated[
        str,
        StringConstraints(strip_whitespace=True, max_length=20),
        AfterValidator(_check_phone),
    ]
    | None,
    BeforeValidator(_empty_to_none),
]
# Spam trap: humans never see the field, so any value means a bot.
Honeypot = Annotated[
    str, Field(default="", max_length=200), AfterValidator(_check_honeypot)
]


class APIModel(BaseModel):
    model_config = ConfigDict(from_attributes=True, str_strip_whitespace=True)


class Page(APIModel, Generic[T]):
    items: list[T]
    next_cursor: str | None


class MessageOut(APIModel):
    message: str
