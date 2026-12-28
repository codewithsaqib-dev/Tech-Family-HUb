"""Admin-managed content (#14 #39 #77 #79 #80 #82 #106), roadmaps (#75), site texts and maintenance mode (#111)."""

import time
import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import utcnow
from app.core.errors import BadRequest, Conflict, NotFound
from app.models import ContentItem, Roadmap, RoadmapProgress, SiteSetting, Upload, User
from app.schemas.content import ContentIn, ContentOut, RoadmapIn, RoadmapOut
from app.services.audit import log_action

# Settings anyone may read, and their allowed shapes (kept small on purpose).
# "support": how to send donations (Fix List 2 #14): bank, JazzCash, Easypaisa or a link, typed by an admin.
PUBLIC_SETTINGS = {"home", "maintenance", "footer_note", "youtube", "support"}
_cache: dict[str, Any] = {"at": 0.0, "maintenance": None}


async def maintenance_state(session: AsyncSession) -> dict[str, Any] | None:
    """#111 cached for 20 seconds so every request doesn't hit the database."""
    if time.monotonic() - _cache["at"] < 20:
        return _cache["maintenance"]
    row = await session.get(SiteSetting, "maintenance")
    state = row.value if row and row.value.get("on") else None
    _cache.update(at=time.monotonic(), maintenance=state)
    return state


class ContentService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def _out(self, rows: list[ContentItem]) -> list[ContentOut]:
        ids = {r.author_id for r in rows if r.author_id}
        names = dict((await self.session.execute(select(User.id, User.full_name).where(User.id.in_(ids)))).all()) if ids else {}
        return [ContentOut.model_validate(r).model_copy(update={"author_name": names.get(r.author_id)}) for r in rows]

    async def browse(self, kind: str, *, q: str | None, field: str | None, tag: str | None, level: str | None,
                     admin: bool, offset: int, limit: int) -> list[ContentOut]:
        stmt = select(ContentItem).where(ContentItem.kind == kind)
        if not admin:
            stmt = stmt.where(ContentItem.status == "published")
        if q:
            like = f"%{q.strip().lower()[:80]}%"
            stmt = stmt.where(func.lower(ContentItem.title).like(like) | func.lower(func.coalesce(ContentItem.summary, "")).like(like))
        if field:
            stmt = stmt.where(ContentItem.field == field)
        if tag:
            stmt = stmt.where(ContentItem.tags.any(tag))
        if level:
            stmt = stmt.where(ContentItem.level == level)
        order = (ContentItem.sort, ContentItem.title) if kind in ("faq", "partner") else (ContentItem.published_at.desc().nulls_first(), ContentItem.created_at.desc())
        stmt = stmt.order_by(*order).offset(offset).limit(min(limit, 100))
        return await self._out(list((await self.session.execute(stmt)).scalars().all()))

    async def get(self, kind: str, slug: str, admin: bool) -> ContentOut:
        r = (await self.session.execute(select(ContentItem).where(ContentItem.kind == kind, ContentItem.slug == slug.lower()))).scalar_one_or_none()
        if r is None or (r.status != "published" and not admin):
            raise NotFound("Not found.")
        return (await self._out([r]))[0]

    async def save(self, admin: User, data: ContentIn, item_id: uuid.UUID | None) -> ContentOut:
        if data.image_id:
            up = await self.session.get(Upload, data.image_id)
            if up is None or not up.is_public:
                raise BadRequest("Upload the image first.")
        dup = (await self.session.execute(select(ContentItem.id).where(
            ContentItem.kind == data.kind, ContentItem.slug == data.slug, ContentItem.id != (item_id or uuid.uuid4())))).first()
        if dup:
            raise Conflict("This link name is taken.")
        if item_id:
            r = await self.session.get(ContentItem, item_id)
            if r is None:
                raise NotFound("Not found.")
            for k, v in data.model_dump().items():
                setattr(r, k, v)
        else:
            r = ContentItem(**data.model_dump(), author_id=admin.id)
            self.session.add(r)
        if r.status == "published" and r.published_at is None:
            r.published_at = utcnow()
        log_action(self.session, admin, f"content.{data.kind}", "content", None, f"Saved {data.kind}: {data.title} ({data.status})")
        await self.session.commit()
        return (await self._out([r]))[0]

    async def delete(self, admin: User, item_id: uuid.UUID) -> None:
        r = await self.session.get(ContentItem, item_id)
        if r is None:
            raise NotFound("Not found.")
        log_action(self.session, admin, "content.delete", "content", r.id, f"Deleted {r.kind}: {r.title}")
        await self.session.delete(r)
        await self.session.commit()

    # ---- roadmaps (#75) ----
    async def _roadmap_out(self, r: Roadmap, viewer: User | None) -> RoadmapOut:
        learners = (await self.session.execute(select(func.count()).where(RoadmapProgress.roadmap_id == r.id))).scalar_one()
        done: list[int] = []
        if viewer:
            p = await self.session.get(RoadmapProgress, (viewer.id, r.id))
            done = list(p.done) if p else []
        return RoadmapOut(id=r.id, slug=r.slug, title=r.title, field=r.field, description=r.description, steps=r.steps,
                          status=r.status, sort=r.sort, done=done, learners=int(learners))

    async def roadmaps(self, viewer: User | None, admin: bool) -> list[RoadmapOut]:
        stmt = select(Roadmap).order_by(Roadmap.sort, Roadmap.title)
        if not admin:
            stmt = stmt.where(Roadmap.status == "published")
        return [await self._roadmap_out(r, viewer) for r in (await self.session.execute(stmt)).scalars().all()]

    async def roadmap(self, slug: str, viewer: User | None, admin: bool) -> RoadmapOut:
        r = (await self.session.execute(select(Roadmap).where(Roadmap.slug == slug.lower()))).scalar_one_or_none()
        if r is None or (r.status != "published" and not admin):
            raise NotFound("Roadmap not found.")
        return await self._roadmap_out(r, viewer)

    async def save_roadmap(self, admin: User, data: RoadmapIn, rid: uuid.UUID | None) -> RoadmapOut:
        values = data.model_dump(mode="json")
        if rid:
            r = await self.session.get(Roadmap, rid)
            if r is None:
                raise NotFound("Roadmap not found.")
            for k, v in values.items():
                setattr(r, k, v)
        else:
            if (await self.session.execute(select(Roadmap.id).where(Roadmap.slug == data.slug))).first():
                raise Conflict("This link name is taken.")
            r = Roadmap(**values)
            self.session.add(r)
        log_action(self.session, admin, "roadmap.save", "roadmap", None, f"Saved roadmap {data.title}")
        await self.session.commit()
        return await self._roadmap_out(r, admin)

    async def progress(self, user: User, roadmap_id: uuid.UUID, done: list[int]) -> RoadmapOut:
        r = await self.session.get(Roadmap, roadmap_id)
        if r is None or r.status != "published":
            raise NotFound("Roadmap not found.")
        clean = sorted({i for i in done if 0 <= i < len(r.steps)})
        before = (await self.session.execute(select(RoadmapProgress.done).where(
            RoadmapProgress.user_id == user.id, RoadmapProgress.roadmap_id == r.id))).scalar_one_or_none() or []
        await self.session.execute(insert(RoadmapProgress).values(user_id=user.id, roadmap_id=r.id, done=clean)
                                   .on_conflict_do_update(index_elements=["user_id", "roadmap_id"], set_={"done": clean, "updated_at": utcnow()}))
        if set(clean) - set(before):
            # Fix List 2 #26: finishing a roadmap step counts for the daily streak.
            from app.services.phase4_service import record_activity

            await record_activity(self.session, user.id, "roadmap_step")
        await self.session.commit()
        return await self._roadmap_out(r, user)

    async def my_roadmaps(self, user: User) -> list[RoadmapOut]:
        ids = (await self.session.execute(select(RoadmapProgress.roadmap_id).where(RoadmapProgress.user_id == user.id))).scalars().all()
        rows = (await self.session.execute(select(Roadmap).where(Roadmap.id.in_(ids)))).scalars().all() if ids else []
        return [await self._roadmap_out(r, user) for r in rows]

    # ---- site settings (#106, #111) ----
    async def settings(self, include_private: bool) -> dict[str, Any]:
        rows = (await self.session.execute(select(SiteSetting))).scalars().all()
        return {r.key: r.value for r in rows if include_private or r.key in PUBLIC_SETTINGS}

    async def set_setting(self, admin: User, key: str, value: dict[str, Any]) -> dict[str, Any]:
        if key not in PUBLIC_SETTINGS:
            raise BadRequest("Unknown setting.")
        if key == "maintenance":
            value = {"on": bool(value.get("on")), "message": str(value.get("message") or "")[:500]}
        elif key == "support":
            fields = ("why", "bank", "jazzcash", "easypaisa", "link", "note")
            value = {k: str(value.get(k) or "").strip()[:600] for k in fields}
            if value["link"] and not value["link"].startswith("https://"):
                raise BadRequest("The donation link must start with https://")
        await self.session.execute(insert(SiteSetting).values(key=key, value=value, updated_by=admin.id)
                                   .on_conflict_do_update(index_elements=["key"], set_={"value": value, "updated_by": admin.id, "updated_at": utcnow()}))
        log_action(self.session, admin, f"site.{key}", "site_setting", None, f"Changed site setting {key}")
        await self.session.commit()
        _cache["at"] = 0.0
        return await self.settings(True)
