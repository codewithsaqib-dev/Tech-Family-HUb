import uuid
from datetime import datetime
from typing import Annotated

from pydantic import EmailStr, StringConstraints

from app.schemas.common import APIModel, Honeypot, Name


class ContactIn(APIModel):
    name: Name
    email: Annotated[EmailStr, StringConstraints(strip_whitespace=True, max_length=254)]
    subject: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=3, max_length=150)
    ]
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=10, max_length=5000)
    ]
    website: Honeypot = ""


class ContactMessageOut(APIModel):
    id: uuid.UUID
    name: str
    email: str
    subject: str
    message: str
    handled: bool
    created_at: datetime


class MessageHandledIn(APIModel):
    handled: bool
