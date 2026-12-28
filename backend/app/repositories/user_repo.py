import uuid
from collections.abc import AsyncIterator, Sequence

from sqlalchemy import Select, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.pagination import apply_keyset, encode_cursor, split_page
from app.models import Profile, User
from app.models.enums import AccountStatus, Role
from app.repositories.utils import like_pattern


class UserRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get(self, user_id: uuid.UUID) -> User | None:
        stmt = (
            select(User).options(selectinload(User.profile)).where(User.id == user_id)
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_by_email(self, email: str) -> User | None:
        stmt = (
            select(User)
            .options(selectinload(User.profile))
            .where(User.email == email.lower())
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def email_exists(self, email: str) -> bool:
        stmt = select(User.id).where(User.email == email.lower()).limit(1)
        return (await self.session.execute(stmt)).first() is not None

    def add(self, user: User, profile: Profile | None) -> None:
        self.session.add(user)
        if profile is not None:
            user.profile = profile
            self.session.add(profile)

    def _filtered(
        self, q: str | None, role: Role | None, status: AccountStatus | None
    ) -> Select[tuple[User]]:
        stmt = select(User).options(selectinload(User.profile))
        if role:
            stmt = stmt.where(User.role == role)
        if status:
            stmt = stmt.where(User.status == status)
        if q:
            pattern = like_pattern(q)
            stmt = stmt.where(
                or_(
                    func.lower(User.full_name).like(pattern, escape="\\"),
                    User.email.like(pattern, escape="\\"),
                )
            )
        return stmt

    async def list_page(
        self,
        *,
        q: str | None,
        role: Role | None,
        status: AccountStatus | None,
        cursor: str | None,
        limit: int,
    ) -> tuple[Sequence[User], bool]:
        stmt = apply_keyset(
            self._filtered(q, role, status), User.created_at, User.id, cursor, limit
        )
        rows = list((await self.session.execute(stmt)).scalars().all())
        return split_page(rows, limit)

    async def iter_filtered(
        self,
        *,
        q: str | None,
        role: Role | None,
        status: AccountStatus | None,
        batch: int = 500,
    ) -> AsyncIterator[User]:
        """Streams matching users in keyset batches (CSV export) without loading the whole table."""
        cursor: str | None = None
        while True:
            page, has_more = await self.list_page(
                q=q, role=role, status=status, cursor=cursor, limit=batch
            )
            for user in page:
                yield user
            if not has_more or not page:
                return
            last = page[-1]
            cursor = encode_cursor(last.created_at, last.id)

    async def count_members(self) -> int:
        stmt = select(func.count()).select_from(User).where(User.role != Role.ADMIN)
        return int((await self.session.execute(stmt)).scalar_one())

    async def count_by_role(self) -> dict[Role, int]:
        stmt = select(User.role, func.count()).group_by(User.role)
        counts = {role: 0 for role in Role}
        for role, n in (await self.session.execute(stmt)).all():
            counts[Role(role)] = int(n)
        return counts

    async def count_pending_verification(self) -> int:
        stmt = (
            select(func.count())
            .select_from(User)
            .where(User.status == AccountStatus.PENDING_VERIFICATION)
        )
        return int((await self.session.execute(stmt)).scalar_one())

    async def count_distinct_cities(self) -> int:
        stmt = select(func.count(func.distinct(func.lower(Profile.city))))
        return int((await self.session.execute(stmt)).scalar_one())
