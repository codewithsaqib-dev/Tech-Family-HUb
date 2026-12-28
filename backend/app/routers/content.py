import uuid
from typing import Literal

from fastapi import APIRouter, Query, status
from fastapi.responses import Response

from app.core.deps import DB, CurrentUser, OptionalUser, Perm

ContentEdit = Perm("content.edit")
ContentDelete = Perm("content.delete")
ContentSite = Perm("content.site")
from app.models.enums import AdminPermission
from app.schemas.content import ContentIn, ContentKind, ContentOut, ProgressIn, RoadmapIn, RoadmapOut, SiteSettingIn
from app.services.content_service import ContentService

router = APIRouter(tags=["content"])


def _admin(viewer: object) -> bool:
    return bool(viewer and viewer.can(AdminPermission.CONTENT))  # type: ignore[attr-defined]


@router.get("/content", response_model=list[ContentOut])
async def content(db: DB, viewer: OptionalUser, kind: ContentKind, q: str | None = Query(default=None, max_length=80),
                  field: str | None = Query(default=None, max_length=40), tag: str | None = Query(default=None, max_length=40),
                  level: Literal["beginner", "intermediate", "advanced"] | None = None, all: bool = False,
                  offset: int = Query(default=0, ge=0, le=5000), limit: int = Query(default=30, ge=1, le=100)) -> list[ContentOut]:
    return await ContentService(db).browse(kind, q=q, field=field, tag=tag, level=level, admin=all and _admin(viewer), offset=offset, limit=limit)


@router.get("/content/{kind}/{slug}", response_model=ContentOut)
async def content_item(kind: ContentKind, slug: str, db: DB, viewer: OptionalUser) -> ContentOut:
    return await ContentService(db).get(kind, slug, _admin(viewer))


@router.post("/admin/content", response_model=ContentOut, status_code=status.HTTP_201_CREATED)
async def create_content(data: ContentIn, admin: ContentEdit, db: DB) -> ContentOut:
    return await ContentService(db).save(admin, data, None)


@router.put("/admin/content/{item_id}", response_model=ContentOut)
async def update_content(item_id: uuid.UUID, data: ContentIn, admin: ContentEdit, db: DB) -> ContentOut:
    return await ContentService(db).save(admin, data, item_id)


@router.delete("/admin/content/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_content(item_id: uuid.UUID, admin: ContentDelete, db: DB) -> Response:
    await ContentService(db).delete(admin, item_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/roadmaps", response_model=list[RoadmapOut])
async def roadmaps(db: DB, viewer: OptionalUser, all: bool = False) -> list[RoadmapOut]:
    return await ContentService(db).roadmaps(viewer, all and _admin(viewer))


@router.get("/roadmaps/mine", response_model=list[RoadmapOut])
async def my_roadmaps(user: CurrentUser, db: DB) -> list[RoadmapOut]:
    return await ContentService(db).my_roadmaps(user)


@router.get("/roadmaps/{slug}", response_model=RoadmapOut)
async def roadmap(slug: str, db: DB, viewer: OptionalUser) -> RoadmapOut:
    return await ContentService(db).roadmap(slug, viewer, _admin(viewer))


@router.put("/roadmaps/{roadmap_id}/progress", response_model=RoadmapOut)
async def progress(roadmap_id: uuid.UUID, data: ProgressIn, user: CurrentUser, db: DB) -> RoadmapOut:
    return await ContentService(db).progress(user, roadmap_id, data.done)


@router.post("/admin/roadmaps", response_model=RoadmapOut, status_code=status.HTTP_201_CREATED)
async def create_roadmap(data: RoadmapIn, admin: ContentEdit, db: DB) -> RoadmapOut:
    return await ContentService(db).save_roadmap(admin, data, None)


@router.put("/admin/roadmaps/{roadmap_id}", response_model=RoadmapOut)
async def update_roadmap(roadmap_id: uuid.UUID, data: RoadmapIn, admin: ContentEdit, db: DB) -> RoadmapOut:
    return await ContentService(db).save_roadmap(admin, data, roadmap_id)


@router.get("/site")
async def site(db: DB) -> dict[str, object]:
    """Public site texts and maintenance state (#106, #111)."""
    return await ContentService(db).settings(False)


@router.put("/admin/site/{key}")
async def set_site(key: str, data: SiteSettingIn, admin: ContentSite, db: DB) -> dict[str, object]:
    return await ContentService(db).set_setting(admin, key, data.value)
