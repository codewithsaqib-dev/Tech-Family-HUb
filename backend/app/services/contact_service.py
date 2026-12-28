from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ContactMessage
from app.repositories.contact_repo import ContactRepository
from app.schemas.contact import ContactIn


class ContactService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = ContactRepository(session)

    async def create(self, data: ContactIn) -> None:
        self.repo.add(ContactMessage(**data.model_dump(exclude={"website"})))
        await self.session.commit()
