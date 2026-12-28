import uuid

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response

from app.core.deps import DB, CurrentUser, Perm, ensure_company
from app.core.rate_limit import rate_limit
from app.schemas.common import APIModel
from app.schemas.inbox import (
    ConversationDetail,
    ConversationOut,
    ConversationReportActionIn,
    ConversationReportIn,
    ConversationReportOut,
    NotificationList,
    SendMessageIn,
    StartConversationIn,
)
from app.services.inbox_service import InboxService, NotificationService

async def _company_messages(user: CurrentUser) -> None:
    """Fix List 2 #17: a company team member needs "See and reply to messages"."""
    ensure_company(user, "messages.reply")


router = APIRouter(tags=["inbox"])


class MarkReadIn(APIModel):
    ids: list[uuid.UUID] | None = None


@router.get("/notifications", response_model=NotificationList)
async def notifications(user: CurrentUser, db: DB) -> NotificationList:
    return await NotificationService(db).latest(user)


@router.get("/notifications/counts")
async def counts(user: CurrentUser, db: DB) -> dict[str, int]:
    """Unread notifications and conversations, for the bell and the Messages link (polled)."""
    return await NotificationService(db).counts(user)


@router.post("/notifications/read", response_model=NotificationList)
async def mark_read(data: MarkReadIn, user: CurrentUser, db: DB) -> NotificationList:
    return await NotificationService(db).mark_read(user, data.ids)


@router.get("/messages", response_model=list[ConversationOut], dependencies=[Depends(_company_messages)])
async def inbox(user: CurrentUser, db: DB) -> list[ConversationOut]:
    return await InboxService(db).inbox(user)


@router.post(
    "/messages",
    response_model=ConversationDetail,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(_company_messages), Depends(rate_limit("message_start", 20, 3600))],
)
async def start(
    data: StartConversationIn, user: CurrentUser, db: DB
) -> ConversationDetail:
    return await InboxService(db).start(user, data.user_id, data.body)


@router.get("/messages/{conv_id}", response_model=ConversationDetail, dependencies=[Depends(_company_messages)])
async def open_conversation(
    conv_id: uuid.UUID, user: CurrentUser, db: DB
) -> ConversationDetail:
    return await InboxService(db).open(user, conv_id)


@router.post(
    "/messages/{conv_id}",
    response_model=ConversationDetail,
    dependencies=[Depends(_company_messages), Depends(rate_limit("message_send", 30, 300))],
)
async def send(
    conv_id: uuid.UUID, data: SendMessageIn, user: CurrentUser, db: DB
) -> ConversationDetail:
    return await InboxService(db).send(user, conv_id, data.body)


@router.post("/messages/{conv_id}/block", response_model=ConversationDetail)
async def block(
    conv_id: uuid.UUID, user: CurrentUser, db: DB, on: bool = Query(default=True)
) -> ConversationDetail:
    return await InboxService(db).set_block(user, conv_id, on)


@router.post("/messages/{conv_id}/report", status_code=status.HTTP_204_NO_CONTENT)
async def report(
    conv_id: uuid.UUID, data: ConversationReportIn, user: CurrentUser, db: DB
) -> Response:
    await InboxService(db).report(user, conv_id, data)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/admin/conversation-reports", response_model=list[ConversationReportOut])
async def admin_reports(
    admin: Perm("reports.view"),  # type: ignore[valid-type]
    db: DB,
    status_filter: str | None = Query(default="open", alias="status"),
) -> list[ConversationReportOut]:
    return await InboxService(db).admin_reports(status_filter or None)


@router.patch(
    "/admin/conversation-reports/{report_id}", status_code=status.HTTP_204_NO_CONTENT
)
async def admin_act(
    report_id: uuid.UUID, data: ConversationReportActionIn, admin: Perm("reports.act"), db: DB  # type: ignore[valid-type]
) -> Response:
    await InboxService(db).admin_act(admin, report_id, data)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
