from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import BadRequest
from app.core.pagination import clamp_limit, encode_cursor
from app.models import Profile, User
from app.repositories.activity_repo import ActivityRepository
from app.repositories.user_repo import UserRepository
from app.schemas.common import Page
from app.schemas.opportunity import ApplicationItemOut, OpportunityOut, SavedItemOut
from app.schemas.user import ProfileIn, ProfileUpdateIn, UserOut

_PROFILE_FIELDS = tuple(ProfileIn.model_fields)


class UserService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.activity = ActivityRepository(session)

    async def update_me(self, user: User, data: ProfileUpdateIn) -> UserOut:
        if data.full_name is not None:
            user.full_name = data.full_name

        if data.profile is not None:
            current = (
                {f: getattr(user.profile, f) for f in _PROFILE_FIELDS}
                if user.profile
                else {}
            )
            patch = data.profile.model_dump(exclude_unset=True)
            try:
                merged = ProfileIn.model_validate({**current, **patch})
            except ValidationError as exc:
                raise _as_request_error(exc) from exc
            values = merged.model_dump(mode="json")
            if user.profile is None:
                user.profile = Profile(user_id=user.id, **values)
            else:
                for key, value in values.items():
                    setattr(user.profile, key, value)

        await self.session.commit()
        fresh = await self.users.get(user.id)
        return UserOut.model_validate(fresh)

    async def saved(
        self, user: User, cursor: str | None, limit: int | None = None
    ) -> Page[SavedItemOut]:
        n = clamp_limit(limit)
        rows, has_more = await self.activity.list_saved(user.id, cursor=cursor, limit=n)
        items = [
            SavedItemOut(
                opportunity=OpportunityOut.model_validate(o).model_copy(
                    update={"is_saved": True}
                ),
                saved_at=at,
            )
            for o, at in rows
        ]
        next_cursor = (
            encode_cursor(rows[-1][1], rows[-1][0].id) if has_more and rows else None
        )
        return Page[SavedItemOut](items=items, next_cursor=next_cursor)

    async def applications(
        self, user: User, cursor: str | None, limit: int | None = None
    ) -> Page[ApplicationItemOut]:
        n = clamp_limit(limit)
        rows, has_more = await self.activity.list_clicks(
            user.id, cursor=cursor, limit=n
        )
        saved = await self.activity.saved_ids(user.id, (o.id for o, _ in rows))
        items = [
            ApplicationItemOut(
                opportunity=OpportunityOut.model_validate(o).model_copy(
                    update={"is_saved": o.id in saved}
                ),
                clicked_at=at,
            )
            for o, at in rows
        ]
        next_cursor = (
            encode_cursor(rows[-1][1], rows[-1][0].id) if has_more and rows else None
        )
        return Page[ApplicationItemOut](items=items, next_cursor=next_cursor)


def _as_request_error(exc: ValidationError) -> BadRequest:
    first = exc.errors()[0]
    field = ".".join(str(p) for p in first.get("loc", ()))
    message = str(first.get("msg", "Invalid profile")).removeprefix("Value error, ")
    return BadRequest(f"{field}: {message}" if field else message)
