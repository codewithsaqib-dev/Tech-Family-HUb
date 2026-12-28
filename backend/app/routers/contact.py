from fastapi import APIRouter, Depends, status

from app.core.deps import DB
from app.core.rate_limit import rate_limit
from app.schemas.common import MessageOut
from app.schemas.contact import ContactIn
from app.services.contact_service import ContactService

router = APIRouter(prefix="/contact", tags=["contact"])


@router.post(
    "",
    response_model=MessageOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("contact", 5, 600))],
)
async def send_message(data: ContactIn, db: DB) -> MessageOut:
    await ContactService(db).create(data)
    return MessageOut(message="Thanks! We will reply within 24 hours.")
