import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import StringConstraints

from app.models.enums import Role
from app.schemas.common import APIModel


class NotificationOut(APIModel):
    id: uuid.UUID
    kind: str
    title: str
    body: str | None
    link: str | None
    read_at: datetime | None
    created_at: datetime


class NotificationList(APIModel):
    items: list[NotificationOut]
    unread: int


class PersonRef(APIModel):
    id: uuid.UUID
    full_name: str
    role: Role
    username: str | None = None
    avatar_id: uuid.UUID | None = None
    verified: bool = False


class ConversationOut(APIModel):
    id: uuid.UUID
    other: PersonRef
    last_message: str | None
    last_message_at: datetime
    unread: bool
    blocked: bool
    blocked_by_me: bool
    can_send: bool


class MessageOut(APIModel):
    id: uuid.UUID
    sender_id: uuid.UUID
    body: str
    created_at: datetime


class ConversationDetail(ConversationOut):
    messages: list[MessageOut]


MessageBody = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)
]


class StartConversationIn(APIModel):
    user_id: uuid.UUID
    body: MessageBody


class SendMessageIn(APIModel):
    body: MessageBody


class ConversationReportIn(APIModel):
    reason: Literal["spam", "scam", "harassment", "other"]
    details: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=1000)
    ] = None


class ConversationReportOut(APIModel):
    id: uuid.UUID
    conversation_id: uuid.UUID
    reporter: PersonRef
    other: PersonRef
    reason: str
    details: str | None
    status: str
    created_at: datetime
    messages: list[MessageOut]


class ConversationReportActionIn(APIModel):
    status: Literal["dismissed", "action_taken"]
    suspend_user_id: uuid.UUID | None = None
