"""#35 Career Profile and everything built on it: public profile (#55), directory and Find Talent (#11, #25),
alumni (#61), views (#56), endorsements (#58), recommendations (#59), verified members (#18), spotlight (#60),
download my data (#51) and the Word resume (35-8)."""

import hashlib
import io
import uuid
from datetime import timedelta
from typing import Any

from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.clock import today_local, utcnow
from app.core.config import settings
from app.core.errors import BadRequest, Conflict, Forbidden, NotFound
from app.core.pagination import clamp_limit, encode_cursor
from app.models import Profile, ProfileEntry, Recommendation, Upload, User
from app.models.enums import AdminPermission, Role
from app.repositories.activity_repo import ActivityRepository
from app.repositories.career_repo import CareerRepository, UploadRepository
from app.repositories.user_repo import UserRepository
from app.schemas.career import (
    ENTRY_SCHEMAS,
    CareerBasicsIn,
    CareerOut,
    CareerSettingsIn,
    Completeness,
    EntryIn,
    EntryOut,
    PersonCard,
    PublicProfileOut,
    RecommendationIn,
    RecommendationOut,
    SpotlightOut,
    UniversityCount,
    UploadOut,
)
from app.schemas.common import Page
from app.services.audit import log_action

# Roles that have a career profile. Companies get their own form (#40); admins have none.
CAREER_ROLES = frozenset(
    {Role.STUDENT, Role.PROFESSIONAL, Role.FREELANCER, Role.CLIENT}
)
MAX_ENTRIES_PER_KIND = 30


def _profile_of(user: User) -> Profile:
    if user.role not in CAREER_ROLES or user.profile is None:
        raise Forbidden(
            "The career profile is for members. Companies have their own company profile."
        )
    return user.profile


def completeness(user: User, p: Profile, counts: dict[str, int]) -> Completeness:
    """#23: what share of the profile is filled, and hints for what is left."""
    checks: list[tuple[bool, str]] = [
        (p.avatar_id is not None, "Add a profile photo"),
        (bool(p.headline), "Add a headline (e.g. 'Frontend developer, React')"),
        (bool(p.bio), "Write a few lines about yourself"),
        (
            p.date_of_birth is not None and p.gender is not None,
            "Add your date of birth and gender",
        ),
        (bool(p.phone or p.whatsapp), "Add a phone or WhatsApp number"),
        (counts.get("education", 0) > 0, "Add your education"),
        (len(p.skills) >= 3, "Add at least 3 skills"),
        (len(p.languages) > 0, "Add the languages you speak"),
        (
            counts.get("experience", 0) + counts.get("certificate", 0) > 0,
            "Add experience or a certificate",
        ),
        (bool(p.username), "Choose your public profile link"),
    ]
    done = sum(1 for ok, _ in checks if ok)
    return Completeness(
        percent=round(done * 100 / len(checks)),
        missing=[hint for ok, hint in checks if not ok],
    )


def card(user: User) -> PersonCard:
    p = user.profile
    assert p is not None and p.username
    return PersonCard(
        username=p.username,
        full_name=user.full_name,
        role=user.role,
        headline=p.headline,
        city=p.city,
        institution=p.institution,
        fields=p.fields,  # type: ignore[arg-type]
        work_status=p.work_status,
        skills=[s["name"] for s in p.skills][:8],
        avatar_id=p.avatar_id,
        verified=p.verified_at is not None,
    )


class CareerService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = CareerRepository(session)
        self.uploads = UploadRepository(session)
        self.users = UserRepository(session)

    # ---------------- files ----------------
    async def upload(
        self, user: User, kind: str, filename: str, data: bytes
    ) -> UploadOut:
        saved = storage.store(kind, data)
        row = Upload(
            owner_id=user.id,
            kind=kind,
            is_public=saved.is_public,
            content_type=saved.content_type,
            size_bytes=saved.size_bytes,
            original_name=(filename or "file")[:200],
            stored_name=saved.stored_name,
        )
        self.uploads.add(row)
        await self.session.commit()
        return UploadOut.model_validate(row)

    async def file_for(self, file_id: uuid.UUID, viewer: User | None) -> Upload:
        row = await self.uploads.get(file_id)
        if row is None:
            raise NotFound("File not found.")
        if row.is_public:
            return row
        if viewer is None:
            raise NotFound("File not found.")
        if (
            viewer.id == row.owner_id
            or viewer.can(AdminPermission.MEMBERS)
            or viewer.can(AdminPermission.COMPANIES)
        ):
            return row
        # A company may open the CV of someone who applied to one of its jobs (M3 adds that check).
        from app.services.access import company_may_open_file

        if await company_may_open_file(self.session, viewer, row):
            return row
        raise NotFound("File not found.")

    async def delete_file(self, user: User, file_id: uuid.UUID) -> None:
        row = await self.uploads.get(file_id)
        if row is None or row.owner_id != user.id:
            raise NotFound("File not found.")
        name = row.stored_name
        await self.session.delete(row)
        await self.session.commit()
        storage.remove(name)

    async def _own_file(
        self, user: User, file_id: uuid.UUID, kinds: tuple[str, ...]
    ) -> Upload:
        row = await self.uploads.get(file_id)
        if row is None or row.owner_id != user.id or row.kind not in kinds:
            raise BadRequest("Upload the file first, then save.")
        return row

    # ---------------- own profile ----------------
    async def mine(self, user: User) -> CareerOut:
        p = _profile_of(user)
        entries = await self.repo.entries(user.id)
        counts = await self.repo.entry_counts(user.id)
        comp = completeness(user, p, counts)
        if user.referred_by:
            from app.services.community_service import on_profile_progress

            await on_profile_progress(self.session, user, comp.percent)
        return CareerOut(
            user_id=user.id,
            full_name=user.full_name,
            email=user.email,
            role=user.role,
            username=p.username,
            headline=p.headline,
            bio=p.bio,
            date_of_birth=p.date_of_birth,
            gender=p.gender,
            phone=p.phone,
            whatsapp=p.whatsapp,
            country=p.country,
            province=p.province,
            district=p.district,
            city=p.city,
            address=p.address,
            institution=p.institution,
            fields=p.fields,  # type: ignore[arg-type]
            employment_status=p.employment_status,
            work_status=p.work_status,
            skills=p.skills,
            languages=p.languages,
            extra_links=p.extra_links,
            linkedin_url=p.linkedin_url,
            github_url=p.github_url,
            portfolio_url=p.portfolio_url,
            other_url=p.other_url,
            freelance=p.freelance,
            resume_settings=p.resume_settings,
            is_public=p.is_public,
            show_in_directory=p.show_in_directory,
            avatar_id=p.avatar_id,
            cv_id=p.cv_id,
            verified=p.verified_at is not None,
            entries=[EntryOut.model_validate(e) for e in entries],
            completeness=comp,
            views_7d=await self.repo.views_since(
                user.id, today_local() - timedelta(days=6)
            ),
            endorsements=await self.repo.endorsement_counts(user.id),
        )

    async def update_basics(self, user: User, data: CareerBasicsIn) -> CareerOut:
        p = _profile_of(user)
        for key, value in data.model_dump().items():
            setattr(p, key, value)
        await self.session.commit()
        return await self.mine(user)

    async def update_settings(self, user: User, data: CareerSettingsIn) -> CareerOut:
        p = _profile_of(user)
        values = data.model_dump(exclude_unset=True, mode="json")
        if "username" in values:
            name = values.pop("username")
            if name and await self.repo.username_taken(name, user.id):
                raise Conflict("This profile link is taken. Try another one.")
            p.username = name
        for key in (
            "skills",
            "languages",
            "extra_links",
            "freelance",
            "resume_settings",
        ):
            if key in values and values[key] is not None:
                if key == "skills":
                    seen: set[str] = set()
                    unique = []
                    for s in values[key]:
                        if s["name"].lower() not in seen:
                            seen.add(s["name"].lower())
                            unique.append(s)
                    values[key] = unique
                setattr(p, key, values[key])
        for key in ("work_status", "is_public", "show_in_directory"):
            if key in values and values[key] is not None:
                setattr(p, key, values[key])
        if p.show_in_directory and not p.username:
            raise BadRequest(
                "Choose your public profile link before showing yourself in the directory."
            )
        if data.avatar_id:
            p.avatar_id = (await self._own_file(user, data.avatar_id, ("avatar",))).id
        elif data.clear_avatar:
            p.avatar_id = None
        if data.cv_id:
            p.cv_id = (await self._own_file(user, data.cv_id, ("cv",))).id
        elif data.clear_cv:
            p.cv_id = None
        await self.session.commit()
        return await self.mine(user)

    def _validate_entry(self, kind: str, data: dict[str, Any]) -> dict[str, Any]:
        schema = ENTRY_SCHEMAS.get(kind)
        if schema is None:
            raise NotFound("Unknown section.")
        try:
            return schema.model_validate(data).model_dump(mode="json")
        except ValidationError as exc:
            first = exc.errors()[0]
            field = ".".join(str(x) for x in first.get("loc", ()))
            msg = str(first.get("msg", "Invalid value")).removeprefix("Value error, ")
            raise BadRequest(f"{field}: {msg}" if field else msg) from exc

    async def add_entry(self, user: User, kind: str, body: EntryIn) -> CareerOut:
        _profile_of(user)
        data = self._validate_entry(kind, body.data)
        counts = await self.repo.entry_counts(user.id)
        if counts.get(kind, 0) >= MAX_ENTRIES_PER_KIND:
            raise BadRequest(f"You can add up to {MAX_ENTRIES_PER_KIND} items here.")
        file_id = None
        if body.file_id:
            file_id = (
                await self._own_file(
                    user, body.file_id, ("certificate", "education_doc", "attachment")
                )
            ).id
        self.session.add(
            ProfileEntry(
                user_id=user.id,
                kind=kind,
                data=data,
                file_id=file_id,
                sort=await self.repo.next_sort(user.id, kind),
            )
        )
        await self.session.commit()
        return await self.mine(user)

    async def update_entry(
        self, user: User, entry_id: uuid.UUID, body: EntryIn
    ) -> CareerOut:
        entry = await self.repo.entry_owned(user.id, entry_id)
        if entry is None:
            raise NotFound("Item not found.")
        entry.data = self._validate_entry(entry.kind, body.data)
        if body.file_id:
            entry.file_id = (
                await self._own_file(
                    user, body.file_id, ("certificate", "education_doc", "attachment")
                )
            ).id
        await self.session.commit()
        return await self.mine(user)

    async def delete_entry(self, user: User, entry_id: uuid.UUID) -> CareerOut:
        entry = await self.repo.entry_owned(user.id, entry_id)
        if entry is None:
            raise NotFound("Item not found.")
        await self.session.delete(entry)
        await self.session.commit()
        return await self.mine(user)

    # ---------------- public profile ----------------
    async def public(
        self, username: str, viewer: User | None, viewer_ip: str, count_view: bool = True
    ) -> PublicProfileOut:
        user = await self.repo.by_username(username)
        p = user.profile if user else None
        is_me = viewer is not None and user is not None and viewer.id == user.id
        is_admin = viewer is not None and viewer.role == Role.ADMIN
        if user is None or p is None or not (p.is_public or is_me or is_admin):
            raise NotFound("This profile is private or does not exist.")
        if not is_me and count_view:
            key = (
                str(viewer.id)
                if viewer
                else hashlib.sha256(
                    f"{viewer_ip}|{settings.SECRET_KEY}".encode()
                ).hexdigest()[:40]
            )
            await self.repo.record_view(user.id, key, today_local())
            await self.session.commit()
        entries = [e for e in await self.repo.entries(user.id)]
        recs = await self.repo.recommendations(user.id, ("approved",))
        from app.services.badges import badges_for

        return PublicProfileOut(
            **card(user).model_dump(),
            user_id=user.id,
            bio=p.bio,
            country=p.country,
            linkedin_url=p.linkedin_url,
            github_url=p.github_url,
            portfolio_url=p.portfolio_url,
            other_url=p.other_url,
            extra_links=p.extra_links,
            languages=p.languages,
            skill_levels=p.skills,
            freelance=p.freelance
            if user.role == Role.FREELANCER or p.work_status == "freelance"
            else None,
            # Public entries never include the uploaded proof file.
            entries=[
                EntryOut(id=e.id, kind=e.kind, data=e.data, file_id=None, sort=e.sort)
                for e in entries
            ],
            endorsements=await self.repo.endorsement_counts(user.id),
            my_endorsements=await self.repo.my_endorsements(user.id, viewer.id)
            if viewer
            else [],
            recommendations=[_rec_out(r, n, u) for r, n, u in recs],
            badges=await badges_for(self.session, user.id),
            is_me=is_me,
        )

    async def directory(
        self, *, cursor: str | None, limit: int | None, **filters: Any
    ) -> Page[PersonCard]:
        n = clamp_limit(limit)
        rows, has_more = await self.repo.directory_page(
            cursor=cursor, limit=n, **filters
        )
        next_cursor = (
            encode_cursor(rows[-1].created_at, rows[-1].id)
            if has_more and rows
            else None
        )
        return Page[PersonCard](items=[card(u) for u in rows], next_cursor=next_cursor)

    async def universities(self) -> list[UniversityCount]:
        return [
            UniversityCount(name=n, members=c)
            for n, c in await self.repo.universities()
        ]

    async def spotlight(self) -> list[SpotlightOut]:
        return [
            SpotlightOut(
                person=card(u), note=u.profile.spotlight_note if u.profile else None
            )
            for u in await self.repo.spotlight()
        ]

    # ---------------- endorsements & recommendations ----------------
    async def _target(self, username: str, me: User) -> User:
        user = await self.repo.by_username(username)
        if user is None or user.profile is None or not user.profile.is_public:
            raise NotFound("Profile not found.")
        if user.id == me.id:
            raise BadRequest("You can't do this on your own profile.")
        return user

    async def endorse(
        self, username: str, skill: str, me: User, on: bool
    ) -> dict[str, int]:
        user = await self._target(username, me)
        names = {s["name"].lower(): s["name"] for s in user.profile.skills}  # type: ignore[union-attr]
        real = names.get(skill.strip().lower())
        if real is None:
            raise NotFound("This skill is not on the profile.")
        if on:
            await self.repo.endorse(user.id, real, me.id)
        else:
            await self.repo.unendorse(user.id, real, me.id)
        await self.session.commit()
        return await self.repo.endorsement_counts(user.id)

    async def recommend(self, username: str, me: User, data: RecommendationIn) -> None:
        user = await self._target(username, me)
        if await self.repo.has_recommended(user.id, me.id):
            raise Conflict("You have already written a recommendation for this member.")
        self.session.add(
            Recommendation(
                user_id=user.id, author_id=me.id, relation=data.relation, body=data.body
            )
        )
        await self.session.commit()
        from app.services.notify import notify

        await notify(
            self.session,
            user.id,
            "recommendation",
            f"{me.full_name} wrote you a recommendation",
            "Approve it to show it on your profile.",
            "/dashboard/career?tab=recommendations",
        )

    async def my_recommendations(self, user: User) -> list[RecommendationOut]:
        rows = await self.repo.recommendations(
            user.id, ("pending", "approved", "hidden")
        )
        return [_rec_out(r, n, u) for r, n, u in rows]

    async def set_recommendation(
        self, user: User, rec_id: uuid.UUID, status: str
    ) -> list[RecommendationOut]:
        rec = await self.repo.recommendation_owned(user.id, rec_id)
        if rec is None:
            raise NotFound("Recommendation not found.")
        rec.status = status
        await self.session.commit()
        return await self.my_recommendations(user)

    # ---------------- admin (#18, #60) ----------------
    async def admin_flag(
        self, admin: User, user_id: uuid.UUID, flag: str, value: bool, note: str | None
    ) -> None:
        user = await self.users.get(user_id)
        if user is None or user.profile is None or user.role not in CAREER_ROLES:
            raise NotFound("Member not found.")
        p = user.profile
        if flag == "verified":
            p.verified_at = utcnow() if value else None
            p.verified_by = admin.id if value else None
            summary = f"{'Verified' if value else 'Removed verified badge from'} member {user.full_name}"
        else:
            if value and not p.username:
                raise BadRequest("This member has no public profile link yet.")
            p.spotlight_at = utcnow() if value else None
            p.spotlight_note = note if value else None
            summary = f"{'Spotlighted' if value else 'Removed spotlight from'} {user.full_name}"
        log_action(
            self.session, admin, f"member_{flag}", "user", user.id, summary
        )
        await self.session.commit()
        if value:
            from app.services.notify import notify

            text = (
                "You now have the Verified member badge."
                if flag == "verified"
                else "You are this month's member spotlight!"
            )
            await notify(
                self.session, user.id, f"member_{flag}", text, None, "/dashboard/career"
            )

    # ---------------- #51 download my data ----------------
    async def export(self, user: User) -> dict[str, Any]:
        activity = ActivityRepository(self.session)
        saved, _ = await activity.list_saved(user.id, cursor=None, limit=1000)
        clicks, _ = await activity.list_clicks(user.id, cursor=None, limit=1000)
        p = user.profile
        out: dict[str, Any] = {
            "exported_at": utcnow().isoformat(),
            "account": {
                "id": str(user.id),
                "full_name": user.full_name,
                "email": user.email,
                "role": user.role.value,
                "status": user.status.value,
                "created_at": user.created_at.isoformat(),
                "last_login_at": user.last_login_at.isoformat()
                if user.last_login_at
                else None,
            },
            "profile": None,
            "entries": [],
            "saved_opportunities": [
                {
                    "title": o.title,
                    "company": o.company_name,
                    "saved_at": at.isoformat(),
                }
                for o, at in saved
            ],
            "apply_clicks": [
                {
                    "title": o.title,
                    "company": o.company_name,
                    "clicked_at": at.isoformat(),
                }
                for o, at in clicks
            ],
            "files": [
                {
                    "kind": f.kind,
                    "name": f.original_name,
                    "uploaded_at": f.created_at.isoformat(),
                }
                for f in await self.uploads.list_for(user.id)
            ],
        }
        if p is not None:
            out["profile"] = {
                c: _plain(getattr(p, c)) for c in Profile.__table__.columns.keys()  # noqa: SIM118
            }
            out["entries"] = [
                {"kind": e.kind, **e.data} for e in await self.repo.entries(user.id)
            ]
            out["recommendations_received"] = [
                {"from": n, "relation": r.relation, "text": r.body, "status": r.status}
                for r, n, _ in await self.repo.recommendations(
                    user.id, ("pending", "approved", "hidden")
                )
            ]
        from app.services.data_export import extra_export

        out.update(await extra_export(self.session, user))
        return out

    # ---------------- 35-8 resume as Word ----------------
    async def resume_docx(self, user: User) -> bytes:
        from docx import Document
        from docx.shared import Pt, RGBColor

        mine = await self.mine(user)
        rs = {
            "sections": [
                "summary",
                "education",
                "certificate",
                "experience",
                "skills",
                "languages",
                "honor",
                "project",
                "links",
            ],
            "show_phone": True,
            "show_email": True,
            "show_address": False,
            "color": "blue",
            **mine.resume_settings,
        }
        colors = {
            "blue": "1D4ED8",
            "teal": "0F766E",
            "green": "15803D",
            "orange": "C2410C",
            "rose": "BE123C",
            "slate": "334155",
        }
        accent = RGBColor.from_string(colors.get(rs.get("color", "blue"), "1D4ED8"))
        doc = Document()
        style = doc.styles["Normal"]
        style.font.name = "Calibri"
        style.font.size = Pt(10.5)

        title = doc.add_paragraph()
        run = title.add_run(mine.full_name)
        run.bold = True
        run.font.size = Pt(22)
        run.font.color.rgb = accent
        if mine.headline:
            doc.add_paragraph(mine.headline).runs[0].italic = True
        contact = [
            x
            for x in [
                mine.email if rs["show_email"] else None,
                (mine.phone or mine.whatsapp) if rs["show_phone"] else None,
                ", ".join(
                    x
                    for x in [
                        mine.address if rs["show_address"] else None,
                        mine.city,
                        mine.country,
                    ]
                    if x
                ),
            ]
            if x
        ]
        doc.add_paragraph(" · ".join(contact))

        def heading(text: str) -> None:
            par = doc.add_paragraph()
            r = par.add_run(text.upper())
            r.bold = True
            r.font.size = Pt(12)
            r.font.color.rgb = accent

        def dates(d: dict[str, Any]) -> str:
            start = d.get("start_date") or ""
            end = d.get("end_date") or (
                "Present"
                if d.get("current") or d.get("status") in ("in_progress", "ongoing")
                else ""
            )
            return f"{start[:7]} – {end[:7] if end != 'Present' else end}".strip(" –")

        by_kind: dict[str, list[dict[str, Any]]] = {}
        for e in mine.entries:
            by_kind.setdefault(e.kind, []).append(e.data)
        summary = rs.get("summary") or mine.bio
        for section in rs["sections"]:
            if section == "summary" and summary:
                heading("Summary")
                doc.add_paragraph(summary)
            elif section == "experience" and by_kind.get("experience"):
                heading("Experience")
                for d in by_kind["experience"]:
                    par = doc.add_paragraph()
                    par.add_run(f"{d['title']}, {d['organization']}").bold = True
                    par.add_run(f"   {dates(d)}")
                    if d.get("description"):
                        doc.add_paragraph(d["description"])
            elif section == "education" and by_kind.get("education"):
                heading("Education")
                for d in by_kind["education"]:
                    par = doc.add_paragraph()
                    par.add_run(f"{d['degree']}, {d['institute']}").bold = True
                    par.add_run(
                        f"   {dates(d)}"
                        + (f"   ({d['marks']})" if d.get("marks") else "")
                    )
            elif section == "certificate" and by_kind.get("certificate"):
                heading("Certificates & courses")
                for d in by_kind["certificate"]:
                    doc.add_paragraph(
                        f"{d['name']}, {d['organization']}"
                        + (f" ({d['issue_date'][:7]})" if d.get("issue_date") else ""),
                        style="List Bullet",
                    )
            elif section == "skills" and mine.skills:
                heading("Skills")
                doc.add_paragraph(
                    ", ".join(
                        s["name"] + (f" ({s['level']})" if s.get("level") else "")
                        for s in mine.skills
                    )
                )
            elif section == "languages" and mine.languages:
                heading("Languages")
                doc.add_paragraph(
                    ", ".join(f"{x['name']} ({x['level']})" for x in mine.languages)
                )
            elif section == "honor" and by_kind.get("honor"):
                heading("Honors & activities")
                for d in by_kind["honor"]:
                    doc.add_paragraph(
                        d["title"] + (f", {d['issuer']}" if d.get("issuer") else ""),
                        style="List Bullet",
                    )
            elif section == "project" and by_kind.get("project"):
                heading("Projects")
                for d in by_kind["project"]:
                    par = doc.add_paragraph(style="List Bullet")
                    par.add_run(d["title"]).bold = True
                    if d.get("tech_stack"):
                        par.add_run(" · " + ", ".join(d["tech_stack"]))
                    if d.get("url"):
                        par.add_run(f" · {d['url']}")
            elif section == "links":
                links = [
                    x
                    for x in [
                        mine.linkedin_url,
                        mine.github_url,
                        mine.portfolio_url,
                        mine.other_url,
                    ]
                    if x
                ]
                links += [x["url"] for x in mine.extra_links]
                if links:
                    heading("Links")
                    for link in links:
                        doc.add_paragraph(link, style="List Bullet")
        buf = io.BytesIO()
        doc.save(buf)
        return buf.getvalue()


def _plain(v: Any) -> Any:
    if isinstance(v, uuid.UUID):
        return str(v)
    if hasattr(v, "isoformat"):
        return v.isoformat()
    return v


def _rec_out(
    r: Recommendation, author_name: str, author_username: str | None
) -> RecommendationOut:
    return RecommendationOut(
        id=r.id,
        author_name=author_name,
        author_username=author_username,
        relation=r.relation,
        body=r.body,
        status=r.status,
        created_at=r.created_at,
    )
