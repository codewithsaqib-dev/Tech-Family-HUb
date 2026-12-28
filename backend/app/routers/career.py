import uuid
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile, status
from fastapi.responses import FileResponse, JSONResponse, Response

from app.core import storage
from app.core.deps import ensure, DB, CurrentUser, MembersAdmin, OptionalUser
from app.core.rate_limit import client_ip, rate_limit
from app.models.enums import FieldKey, Role
from app.schemas.career import (
    AdminMemberFlagIn,
    CareerBasicsIn,
    CareerOut,
    CareerSettingsIn,
    EntryIn,
    EntryKind,
    PersonCard,
    PublicProfileOut,
    RecommendationIn,
    RecommendationOut,
    RecommendationStatusIn,
    SpotlightOut,
    UniversityCount,
    UploadOut,
)
from app.schemas.common import Page
from app.services.career_service import CareerService

router = APIRouter(tags=["career"])


# ---------------- files ----------------
@router.post(
    "/files",
    response_model=UploadOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("upload", 40, 3600))],
)
async def upload_file(
    user: CurrentUser, db: DB, kind: str = Form(...), file: UploadFile = File(...)
) -> UploadOut:
    from app.core.config import settings

    data = await file.read(settings.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    return await CareerService(db).upload(user, kind, file.filename or "file", data)


@router.get("/files/{file_id}")
async def get_file(
    file_id: uuid.UUID, viewer: OptionalUser, db: DB, download: bool = False
) -> FileResponse:
    row = await CareerService(db).file_for(file_id, viewer)
    headers = {
        # A file id never changes content, so browsers and a CDN (#121) may keep public files for a year.
        "Cache-Control": "public, max-age=31536000, immutable"
        if row.is_public
        else "private, no-store",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; plugin-types application/pdf",
    }
    disposition = (
        "attachment" if download or row.content_type.endswith("document") else "inline"
    )
    return FileResponse(
        storage.path_of(row.stored_name),
        media_type=row.content_type,
        filename=row.original_name,
        content_disposition_type=disposition,
        headers=headers,
    )


@router.delete("/files/{file_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_file(file_id: uuid.UUID, user: CurrentUser, db: DB) -> Response:
    await CareerService(db).delete_file(user, file_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------- my career profile ----------------
@router.get("/career", response_model=CareerOut)
async def my_career(user: CurrentUser, db: DB) -> CareerOut:
    return await CareerService(db).mine(user)


@router.put("/career/basics", response_model=CareerOut)
async def update_basics(data: CareerBasicsIn, user: CurrentUser, db: DB) -> CareerOut:
    return await CareerService(db).update_basics(user, data)


@router.patch("/career", response_model=CareerOut)
async def update_settings(
    data: CareerSettingsIn, user: CurrentUser, db: DB
) -> CareerOut:
    return await CareerService(db).update_settings(user, data)


@router.post(
    "/career/entries/{kind}",
    response_model=CareerOut,
    status_code=status.HTTP_201_CREATED,
)
async def add_entry(
    kind: EntryKind, data: EntryIn, user: CurrentUser, db: DB
) -> CareerOut:
    return await CareerService(db).add_entry(user, kind, data)


@router.put("/career/entries/{entry_id}", response_model=CareerOut)
async def update_entry(
    entry_id: uuid.UUID, data: EntryIn, user: CurrentUser, db: DB
) -> CareerOut:
    return await CareerService(db).update_entry(user, entry_id, data)


@router.delete("/career/entries/{entry_id}", response_model=CareerOut)
async def delete_entry(entry_id: uuid.UUID, user: CurrentUser, db: DB) -> CareerOut:
    return await CareerService(db).delete_entry(user, entry_id)


@router.get("/career/recommendations", response_model=list[RecommendationOut])
async def my_recommendations(user: CurrentUser, db: DB) -> list[RecommendationOut]:
    return await CareerService(db).my_recommendations(user)


@router.patch(
    "/career/recommendations/{rec_id}", response_model=list[RecommendationOut]
)
async def set_recommendation(
    rec_id: uuid.UUID, data: RecommendationStatusIn, user: CurrentUser, db: DB
) -> list[RecommendationOut]:
    return await CareerService(db).set_recommendation(user, rec_id, data.status)


@router.get("/career/resume.docx")
async def resume_docx(user: CurrentUser, db: DB) -> Response:
    data = await CareerService(db).resume_docx(user)
    safe = (
        "".join(ch for ch in user.full_name if ch.isalnum() or ch == " ")
        .strip()
        .replace(" ", "-")
        or "resume"
    )
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{safe}-resume.docx"'},
    )


@router.get(
    "/users/me/export", dependencies=[Depends(rate_limit("export_me", 5, 3600))]
)
async def export_my_data(user: CurrentUser, db: DB) -> JSONResponse:
    """#51 Download my data: everything the site keeps about this account, as one JSON file."""
    data = await CareerService(db).export(user)
    return JSONResponse(
        data,
        headers={
            "Content-Disposition": 'attachment; filename="tech-family-hub-my-data.json"'
        },
    )


# ---------------- people (public) ----------------
@router.get("/people", response_model=Page[PersonCard])
async def directory(
    db: DB,
    q: str | None = Query(default=None, max_length=80),
    field: FieldKey | None = None,
    city: str | None = Query(default=None, max_length=80),
    role: Literal["student", "professional", "freelancer", "client"] | None = None,
    work_status: Literal["open_to_work", "hiring", "freelance", "not_looking"]
    | None = None,
    skill: str | None = Query(default=None, max_length=60),
    institution: str | None = Query(default=None, max_length=120),
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
) -> Page[PersonCard]:
    """#11 Members directory and #25 Find Talent: only members who turned on 'Show me in the directory'."""
    return await CareerService(db).directory(
        cursor=cursor,
        limit=limit,
        q=q,
        field=field.value if field else None,
        city=city,
        role=Role(role) if role else None,
        work_status=work_status,
        skill=skill,
        institution=institution,
    )


@router.get("/people/universities", response_model=list[UniversityCount])
async def universities(db: DB) -> list[UniversityCount]:
    """#61 alumni network: universities with members in the directory."""
    return await CareerService(db).universities()


@router.get("/people/spotlight", response_model=list[SpotlightOut])
async def spotlight(db: DB) -> list[SpotlightOut]:
    """#60 member spotlight for the home page."""
    return await CareerService(db).spotlight()


@router.get("/people/{username}", response_model=PublicProfileOut)
async def public_profile(
    username: str, request: Request, viewer: OptionalUser, db: DB
) -> PublicProfileOut:
    return await CareerService(db).public(username, viewer, client_ip(request))


@router.post(
    "/people/{username}/endorse",
    dependencies=[Depends(rate_limit("endorse", 60, 3600))],
)
async def endorse(
    username: str,
    user: CurrentUser,
    db: DB,
    skill: str = Query(max_length=60),
    on: bool = True,
) -> dict[str, int]:
    return await CareerService(db).endorse(username, skill, user, on)


@router.post(
    "/people/{username}/recommendations",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("recommend", 10, 3600))],
)
async def recommend(
    username: str, data: RecommendationIn, user: CurrentUser, db: DB
) -> dict[str, str]:
    await CareerService(db).recommend(username, user, data)
    return {
        "message": "Thank you. It will show on the profile once the member approves it."
    }


# ---------------- admin (#18, #60) ----------------
@router.patch("/admin/members/{user_id}/{flag}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_member_flag(
    user_id: uuid.UUID,
    flag: Literal["verified", "spotlight"],
    data: AdminMemberFlagIn,
    admin: MembersAdmin,
    db: DB,
) -> Response:
    ensure(admin, "members.verify")
    await CareerService(db).admin_flag(admin, user_id, flag, data.value, data.note)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
