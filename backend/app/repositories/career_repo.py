import uuid
from collections.abc import Sequence
from datetime import date

from sqlalchemy import Select, column, delete, exists, func, or_, select
from sqlalchemy.dialects.postgresql import JSONB, insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.pagination import apply_keyset, split_page
from app.models import (
    Endorsement,
    Profile,
    ProfileEntry,
    ProfileView,
    Recommendation,
    Upload,
    User,
)
from app.models.enums import AccountStatus, Role
from app.repositories.utils import like_pattern


class UploadRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get(self, file_id: uuid.UUID) -> Upload | None:
        return await self.session.get(Upload, file_id)

    def add(self, upload: Upload) -> None:
        self.session.add(upload)

    async def list_for(self, owner_id: uuid.UUID) -> Sequence[Upload]:
        stmt = (
            select(Upload)
            .where(Upload.owner_id == owner_id)
            .order_by(Upload.created_at.desc())
        )
        return (await self.session.execute(stmt)).scalars().all()

    async def stored_names_for(self, owner_id: uuid.UUID) -> list[str]:
        stmt = select(Upload.stored_name).where(Upload.owner_id == owner_id)
        return list((await self.session.execute(stmt)).scalars().all())


class CareerRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # ---- entries ----
    async def entries(self, user_id: uuid.UUID) -> Sequence[ProfileEntry]:
        stmt = (
            select(ProfileEntry)
            .where(ProfileEntry.user_id == user_id)
            .order_by(ProfileEntry.kind, ProfileEntry.sort, ProfileEntry.created_at)
        )
        return (await self.session.execute(stmt)).scalars().all()

    async def entry_owned(
        self, user_id: uuid.UUID, entry_id: uuid.UUID
    ) -> ProfileEntry | None:
        stmt = select(ProfileEntry).where(
            ProfileEntry.id == entry_id, ProfileEntry.user_id == user_id
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def next_sort(self, user_id: uuid.UUID, kind: str) -> int:
        stmt = select(func.coalesce(func.max(ProfileEntry.sort), -1) + 1).where(
            ProfileEntry.user_id == user_id, ProfileEntry.kind == kind
        )
        return int((await self.session.execute(stmt)).scalar_one())

    async def entry_counts(self, user_id: uuid.UUID) -> dict[str, int]:
        stmt = (
            select(ProfileEntry.kind, func.count())
            .where(ProfileEntry.user_id == user_id)
            .group_by(ProfileEntry.kind)
        )
        return {k: int(n) for k, n in (await self.session.execute(stmt)).all()}

    # ---- people ----
    async def by_username(self, username: str) -> User | None:
        stmt = (
            select(User)
            .join(Profile, Profile.user_id == User.id)
            .options(selectinload(User.profile))
            .where(
                Profile.username == username.lower(),
                User.status == AccountStatus.ACTIVE,
            )
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def username_taken(self, username: str, except_user: uuid.UUID) -> bool:
        stmt = (
            select(Profile.user_id)
            .where(Profile.username == username, Profile.user_id != except_user)
            .limit(1)
        )
        return (await self.session.execute(stmt)).first() is not None

    def _directory(
        self,
        *,
        q: str | None,
        field: str | None,
        city: str | None,
        role: Role | None,
        work_status: str | None,
        skill: str | None,
        institution: str | None,
    ) -> Select[tuple[User]]:
        stmt = (
            select(User)
            .join(Profile, Profile.user_id == User.id)
            .options(selectinload(User.profile))
            .where(
                Profile.show_in_directory.is_(True),
                Profile.username.is_not(None),
                User.status == AccountStatus.ACTIVE,
                User.role.notin_([Role.ADMIN, Role.COMPANY]),
            )
        )
        if q:
            p = like_pattern(q)
            stmt = stmt.where(
                or_(
                    func.lower(User.full_name).like(p, escape="\\"),
                    func.lower(Profile.headline).like(p, escape="\\"),
                )
            )
        if field:
            stmt = stmt.where(Profile.fields.any(field))
        if city:
            stmt = stmt.where(func.lower(Profile.city) == city.strip().lower())
        if role:
            stmt = stmt.where(User.role == role)
        if work_status:
            stmt = stmt.where(Profile.work_status == work_status)
        if skill:
            # skills is [{"name": "React", ...}]: case-insensitive match on any skill name.
            elem = (
                func.jsonb_array_elements(Profile.skills)
                .table_valued(column("value", JSONB))
                .alias("sk")
            )
            stmt = stmt.where(
                exists(
                    select(1)
                    .select_from(elem)
                    .where(
                        func.lower(elem.c.value["name"].astext) == skill.strip().lower()
                    )
                )
            )
        if institution:
            stmt = stmt.where(
                func.lower(Profile.institution) == institution.strip().lower()
            )
        return stmt

    async def directory_page(
        self, *, cursor: str | None, limit: int, **filters: object
    ) -> tuple[list[User], bool]:
        stmt = apply_keyset(
            self._directory(**filters), User.created_at, User.id, cursor, limit
        )  # type: ignore[arg-type]
        rows = list((await self.session.execute(stmt)).scalars().all())
        return split_page(rows, limit)

    async def universities(self) -> list[tuple[str, int]]:
        name = func.min(func.trim(Profile.institution))
        stmt = (
            select(name, func.count())
            .join(User, User.id == Profile.user_id)
            .where(
                Profile.show_in_directory.is_(True),
                Profile.institution.is_not(None),
                User.status == AccountStatus.ACTIVE,
            )
            .group_by(func.lower(func.trim(Profile.institution)))
            .order_by(func.count().desc(), name)
            .limit(100)
        )
        return [(n, int(c)) for n, c in (await self.session.execute(stmt)).all()]

    async def spotlight(self) -> Sequence[User]:
        stmt = (
            select(User)
            .join(Profile, Profile.user_id == User.id)
            .options(selectinload(User.profile))
            .where(
                Profile.spotlight_at.is_not(None),
                Profile.username.is_not(None),
                User.status == AccountStatus.ACTIVE,
            )
            .order_by(Profile.spotlight_at.desc())
            .limit(3)
        )
        return (await self.session.execute(stmt)).scalars().all()

    # ---- views (#56) ----
    async def record_view(
        self, profile_user_id: uuid.UUID, viewer_key: str, day: date
    ) -> None:
        stmt = insert(ProfileView).values(
            profile_user_id=profile_user_id, viewer_key=viewer_key, day=day
        )
        await self.session.execute(stmt.on_conflict_do_nothing())

    async def views_since(self, profile_user_id: uuid.UUID, since: date) -> int:
        stmt = select(func.count()).where(
            ProfileView.profile_user_id == profile_user_id, ProfileView.day >= since
        )
        return int((await self.session.execute(stmt)).scalar_one())

    # ---- endorsements (#58) ----
    async def endorsement_counts(self, user_id: uuid.UUID) -> dict[str, int]:
        stmt = (
            select(Endorsement.skill, func.count())
            .where(Endorsement.user_id == user_id)
            .group_by(Endorsement.skill)
        )
        return {s: int(n) for s, n in (await self.session.execute(stmt)).all()}

    async def my_endorsements(
        self, user_id: uuid.UUID, endorser_id: uuid.UUID
    ) -> list[str]:
        stmt = select(Endorsement.skill).where(
            Endorsement.user_id == user_id, Endorsement.endorser_id == endorser_id
        )
        return list((await self.session.execute(stmt)).scalars().all())

    async def endorse(
        self, user_id: uuid.UUID, skill: str, endorser_id: uuid.UUID
    ) -> None:
        stmt = insert(Endorsement).values(
            user_id=user_id, skill=skill, endorser_id=endorser_id
        )
        await self.session.execute(stmt.on_conflict_do_nothing())

    async def unendorse(
        self, user_id: uuid.UUID, skill: str, endorser_id: uuid.UUID
    ) -> None:
        await self.session.execute(
            delete(Endorsement).where(
                Endorsement.user_id == user_id,
                Endorsement.skill == skill,
                Endorsement.endorser_id == endorser_id,
            )
        )

    # ---- recommendations (#59) ----
    async def recommendations(
        self, user_id: uuid.UUID, statuses: tuple[str, ...]
    ) -> list[tuple[Recommendation, str, str | None]]:
        stmt = (
            select(Recommendation, User.full_name, Profile.username)
            .join(User, User.id == Recommendation.author_id)
            .outerjoin(Profile, Profile.user_id == User.id)
            .where(
                Recommendation.user_id == user_id, Recommendation.status.in_(statuses)
            )
            .order_by(Recommendation.created_at.desc())
        )
        return [(r, n, u) for r, n, u in (await self.session.execute(stmt)).all()]

    async def recommendation_owned(
        self, user_id: uuid.UUID, rec_id: uuid.UUID
    ) -> Recommendation | None:
        stmt = select(Recommendation).where(
            Recommendation.id == rec_id, Recommendation.user_id == user_id
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def has_recommended(self, user_id: uuid.UUID, author_id: uuid.UUID) -> bool:
        stmt = (
            select(Recommendation.id)
            .where(
                Recommendation.user_id == user_id, Recommendation.author_id == author_id
            )
            .limit(1)
        )
        return (await self.session.execute(stmt)).first() is not None
