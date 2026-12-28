"""#40 company profile form + admin checklist, #32 public company pages, #101 recruiters,
#57/#74 follows and #131 the scammer watch list."""

import uuid
from typing import Any
from urllib.parse import urlparse

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.clock import today_local, utcnow
from app.core.config import settings
from app.core.errors import BadRequest, Conflict, Forbidden, NotFound
from app.core.security import hash_password
from app.models import CompanyProfile, Follow, Opportunity, Profile, Upload, User, WatchlistEntry
from app.models.enums import AccountStatus, Role
from app.repositories.opportunity_repo import live_filter
from app.repositories.user_repo import UserRepository
from app.schemas.company import (
    AdminCompanyOut,
    CompanyCard,
    CompanyProfileOut,
    CompanyProfilePatch,
    CompanyPublicOut,
    RecruiterIn,
    RecruiterOut,
    RecruiterUpdateIn,
    CompanyOverviewOut,
    FollowUpIn,
    VerificationIn,
    WatchlistIn,
    WatchlistOut,
)
from app.services.audit import log_action
from app.services.notify import add_notification
from app.services.roles_service import RolesService

FREE_MAIL = {"gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "icloud.com", "proton.me", "protonmail.com", "aol.com", "ymail.com"}
CHECKLIST = ("registration_checked", "documents_reviewed", "letter_reviewed", "photos_reviewed", "call_done")

# (attribute, label) for every required part of the form. Socials are the only optional part.
REQUIRED: list[tuple[str, str]] = [
    ("company_name", "Company name"),
    ("slug", "Public page link"),
    ("logo_id", "Logo"),
    ("about", "About / Description"),
    ("founded_year", "Year founded"),
    ("fields", "Fields you work in"),
    ("services", "Services"),
    ("team_size", "Team size"),
    ("country", "Country"),
    ("province", "Province"),
    ("city", "City"),
    ("address", "Full address"),
    ("work_mode", "Work mode"),
    ("website", "Website"),
    ("official_email", "Official email"),
    ("office_phone", "Office phone"),
    ("linkedin_page", "LinkedIn page"),
    ("registration_type", "Registration type"),
    ("registration_number", "Registration number"),
    ("registration_doc_id", "Registration document"),
    ("contact", "Contact Person details"),
    ("authorization_letter_id", "Authorization letter"),
    ("office_photo_ids", "Office photos (2 or more)"),
    ("maps_url", "Google Maps location"),
    ("hiring_roles", "Roles you usually hire for"),
    ("offers_internships", "Internships (yes / no)"),
]

FILE_KINDS = {
    "logo_id": ("logo",),
    "registration_doc_id": ("registration_doc",),
    "authorization_letter_id": ("authorization_letter",),
}


def domain_of(value: str | None) -> str | None:
    if not value:
        return None
    if "@" in value:
        return value.rsplit("@", 1)[1].lower()
    host = urlparse(value if "://" in value else f"https://{value}").hostname or ""
    return host.lower().removeprefix("www.") or None


def missing_fields(p: CompanyProfile) -> list[str]:
    out: list[str] = []
    for attr, label in REQUIRED:
        v = getattr(p, attr)
        if attr == "office_photo_ids":
            if len(v or []) < 2:
                out.append(label)
        elif attr == "offers_internships":
            if v is None:
                out.append(label)
        elif v in (None, "", [], {}):
            out.append(label)
    # The Contact Person email must be on the company's own domain (not Gmail etc.).
    email = (p.contact or {}).get("email")
    site = domain_of(p.website)
    if email and site and domain_of(email) != site and not (domain_of(email) or "").endswith("." + site):
        out.append("Contact Person email on the company's own domain")
    return out


def percent_complete(p: CompanyProfile | None) -> int:
    """Fix List 2 #18: how much of the company profile is filled, as a percentage (not "Still missing: 25")."""
    if p is None:
        return 0
    labels = {label for _, label in REQUIRED}
    missing = [m for m in missing_fields(p) if m in labels]
    return round(100 * (len(REQUIRED) - len(missing)) / len(REQUIRED))


def checklist_complete(v: dict[str, Any]) -> bool:
    return all(v.get(k) is True for k in CHECKLIST) and v.get("call_outcome") == "genuine"


class CompanyService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.users = UserRepository(session)

    # ---------------- helpers ----------------
    def _owner_only(self, user: User) -> None:
        """Only the company owner manages the team, its roles and permissions (Fix List 2 #17)."""
        if user.role != Role.COMPANY:
            raise Forbidden("Only company accounts have a company team.")
        if user.company_owner_id is not None:
            raise Forbidden("Only the company owner can add people and change their permissions.")

    def _may(self, user: User, permission: str) -> None:
        if user.role != Role.COMPANY:
            raise Forbidden("Only company accounts have a company profile.")
        if not user.company_can(permission):
            raise Forbidden("Your company role does not allow this. Ask the company owner.")

    async def _get_or_create(self, company_id: uuid.UUID) -> CompanyProfile:
        p = await self.session.get(CompanyProfile, company_id)
        if p is None:
            owner = await self.users.get(company_id)
            p = CompanyProfile(user_id=company_id, company_name=owner.full_name if owner else None, contact={}, socials={}, culture={}, verification={})
            self.session.add(p)
            await self.session.flush()
        return p

    async def _followers(self, target_id: uuid.UUID) -> int:
        stmt = select(func.count()).where(Follow.target_id == target_id)
        return int((await self.session.execute(stmt)).scalar_one())

    def _out(self, p: CompanyProfile, owner: User, *, is_owner: bool, followers: int) -> CompanyProfileOut:
        missing = missing_fields(p)
        return CompanyProfileOut.model_validate(p).model_copy(
            update={
                "missing": missing,
                "percent": percent_complete(p),
                "is_complete": not missing,
                "is_verified": owner.status == AccountStatus.ACTIVE and checklist_complete(p.verification or {}),
                "is_owner": is_owner,
                "followers": followers,
            }
        )

    async def _check_file(self, owner_ids: set[uuid.UUID], file_id: uuid.UUID, kinds: tuple[str, ...]) -> None:
        row = await self.session.get(Upload, file_id)
        if row is None or row.owner_id not in owner_ids or row.kind not in kinds:
            raise BadRequest("Upload the file first, then save.")

    # ---------------- company's own profile ----------------
    async def mine(self, user: User) -> CompanyProfileOut:
        self._may(user, "profile.view")
        owner = await self.users.get(user.company_id)
        assert owner is not None
        p = await self._get_or_create(owner.id)
        await self.session.commit()
        return self._out(p, owner, is_owner=user.company_owner_id is None, followers=await self._followers(owner.id))

    async def update(self, user: User, data: CompanyProfilePatch) -> CompanyProfileOut:
        self._may(user, "profile.edit")
        owner = await self.users.get(user.company_id)
        assert owner is not None
        p = await self._get_or_create(owner.id)
        values = data.model_dump(exclude_unset=True, mode="json")
        if values.get("slug"):
            taken = (await self.session.execute(
                select(CompanyProfile.user_id).where(CompanyProfile.slug == values["slug"], CompanyProfile.user_id != owner.id)
            )).first()
            if taken:
                raise Conflict("This page link is taken. Try another one.")
        uploaders = {owner.id, user.id}
        for attr, kinds in FILE_KINDS.items():
            if values.get(attr):
                await self._check_file(uploaders, uuid.UUID(values[attr]), kinds)
        for fid in values.get("office_photo_ids") or []:
            await self._check_file(uploaders, uuid.UUID(fid), ("office_photo",))
        for fid in (values.get("culture") or {}).get("photo_ids", []):
            await self._check_file(uploaders, uuid.UUID(fid), ("office_photo",))
        for key, value in values.items():
            if key in ("office_photo_ids",):
                value = [uuid.UUID(x) for x in value or []]
            if key in ("socials", "contact", "culture") and isinstance(value, dict):
                value = {k: v for k, v in value.items() if v not in (None, "")}
            setattr(p, key, value)
        if p.submitted_at is None and not missing_fields(p):
            # Fix List 2 #18: the last part was just filled, so the profile goes to the admins by itself.
            await self.session.flush()
            await self._send_for_verification(p, owner)
        elif p.submitted_at is not None and owner.status == AccountStatus.ACTIVE:
            # Changes after verification are visible straight away, but the admins are told.
            add_notification(
                self.session, owner.id, "company_profile", "Company profile updated",
                "Admins may re-check big changes (registration, contact person).", "/dashboard/company",
            )
        if owner.full_name != p.company_name and p.company_name:
            owner.full_name = p.company_name
        await self.session.commit()
        return self._out(p, owner, is_owner=user.company_owner_id is None, followers=await self._followers(owner.id))

    async def submit(self, user: User) -> CompanyProfileOut:
        """Send the completed form to the admins for verification (it is also sent by itself, Fix List 2 #18,
        the moment the last part is filled)."""
        self._may(user, "profile.edit")
        owner = await self.users.get(user.company_id)
        assert owner is not None
        p = await self._get_or_create(owner.id)
        missing = missing_fields(p)
        if missing:
            raise BadRequest("Complete the form first: " + ", ".join(missing[:6]) + ("..." if len(missing) > 6 else ""))
        await self._send_for_verification(p, owner)
        await self.session.commit()
        return self._out(p, owner, is_owner=user.company_owner_id is None, followers=await self._followers(owner.id))

    async def _send_for_verification(self, p: CompanyProfile, owner: User) -> None:
        """Fix List 2 #18: only a COMPLETE profile reaches the admins as a verification request (incomplete ones
        wait in the admin's follow-up list instead)."""
        p.submitted_at = utcnow()
        hits = await self.watchlist_hits(p, owner)
        p.verification = {**(p.verification or {}), "watchlist_hits": hits}
        admins = (await self.session.execute(select(User).where(User.role == Role.ADMIN, User.status == AccountStatus.ACTIVE))).scalars().all()
        for a in admins:
            if a.can("companies.verify"):
                add_notification(
                    self.session, a.id, "company_submitted",
                    f"{p.company_name} completed its company profile: ready for verification"
                    + (" (WATCH LIST MATCH)" if hits else ""),
                    None, f"/admin/companies/{owner.id}",
                )

    # ---------------- #131 watch list ----------------
    async def watchlist_hits(self, p: CompanyProfile, user: User) -> list[str]:
        contact = p.contact or {}
        candidates = {
            ("email", (user.email or "").lower()),
            ("email", str(contact.get("email", "")).lower()),
            ("email", (p.official_email or "").lower()),
            ("phone", "".join(ch for ch in str(contact.get("phone", "")) if ch.isdigit())[-10:]),
            ("phone", "".join(ch for ch in str(contact.get("whatsapp", "")) if ch.isdigit())[-10:]),
            ("phone", "".join(ch for ch in (p.office_phone or "") if ch.isdigit())[-10:]),
            ("name", (p.company_name or "").strip().lower()),
            ("name", str(contact.get("name", "")).strip().lower()),
            ("domain", domain_of(p.website) or ""),
            ("registration", (p.registration_number or "").strip().lower()),
        }
        candidates = {(k, v) for k, v in candidates if v and v not in FREE_MAIL}
        if not candidates:
            return []
        rows = (await self.session.execute(select(WatchlistEntry))).scalars().all()
        index = {(r.kind, r.value): r for r in rows}
        return [f"{k}: {v}" + (f" ({index[(k, v)].note})" if index[(k, v)].note else "") for k, v in sorted(candidates) if (k, v) in index]

    async def watchlist(self) -> list[WatchlistOut]:
        rows = (await self.session.execute(select(WatchlistEntry).order_by(WatchlistEntry.created_at.desc()))).scalars().all()
        return [WatchlistOut.model_validate(r) for r in rows]

    async def watchlist_add(self, admin: User, data: WatchlistIn) -> list[WatchlistOut]:
        value = data.value.strip().lower()
        if data.kind == "phone":
            value = "".join(ch for ch in value if ch.isdigit())[-10:]
        if data.kind == "domain":
            value = domain_of(value) or value
        self.session.add(WatchlistEntry(kind=data.kind, value=value, note=data.note, added_by=admin.id))
        log_action(self.session, admin, "watchlist.add", "watchlist", None, f"Added {data.kind} to the watch list")
        try:
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise Conflict("This is already on the watch list.") from exc
        return await self.watchlist()

    async def watchlist_remove(self, admin: User, entry_id: uuid.UUID) -> list[WatchlistOut]:
        await self.session.execute(delete(WatchlistEntry).where(WatchlistEntry.id == entry_id))
        log_action(self.session, admin, "watchlist.remove", "watchlist", entry_id, "Removed an entry from the watch list")
        await self.session.commit()
        return await self.watchlist()

    # ---------------- admin: checklist + verification call ----------------
    async def _admin_out(self, p: CompanyProfile, owner: User) -> AdminCompanyOut:
        base = self._out(p, owner, is_owner=False, followers=await self._followers(owner.id))
        return AdminCompanyOut(
            **base.model_dump(),
            account_email=owner.email,
            account_name=owner.full_name,
            account_status=owner.status.value,
            verification=p.verification or {},
            checklist_complete=checklist_complete(p.verification or {}),
        )

    async def admin_get(self, company_id: uuid.UUID) -> AdminCompanyOut:
        owner = await self.users.get(company_id)
        if owner is None or owner.role != Role.COMPANY or owner.company_owner_id is not None:
            raise NotFound("Company not found.")
        p = await self._get_or_create(owner.id)
        await self.session.commit()
        return await self._admin_out(p, owner)

    async def admin_checklist(self, admin: User, company_id: uuid.UUID, data: VerificationIn) -> AdminCompanyOut:
        owner = await self.users.get(company_id)
        if owner is None or owner.role != Role.COMPANY:
            raise NotFound("Company not found.")
        p = await self._get_or_create(owner.id)
        v = dict(p.verification or {})
        changes = data.model_dump(exclude_unset=True)
        v.update({k: val for k, val in changes.items()})
        if changes.get("call_done") or "call_outcome" in changes or "call_notes" in changes:
            v["call_by"] = admin.full_name
            v["call_at"] = utcnow().isoformat()
        p.verification = v
        log_action(
            self.session, admin, "company.checklist", "user", owner.id,
            f"Updated verification checklist for {owner.full_name}: "
            + ", ".join(f"{k}={val}" for k, val in changes.items() if k != "call_notes"),
        )
        await self.session.commit()
        return await self._admin_out(p, owner)

    # ---------------- Fix List 2 #18: every company, with how much it has filled ----------------
    async def overview(self, state: str | None) -> list[CompanyOverviewOut]:
        """Every company account (also those that never opened the profile form), for the admin to follow up."""
        rows = (await self.session.execute(
            select(User, CompanyProfile, Profile)
            .outerjoin(CompanyProfile, CompanyProfile.user_id == User.id)
            .outerjoin(Profile, Profile.user_id == User.id)
            .where(User.role == Role.COMPANY, User.company_owner_id.is_(None))
            .order_by(User.created_at.desc())
            .limit(1000)
        )).all()
        out: list[CompanyOverviewOut] = []
        for u, p, prof in rows:
            missing = missing_fields(p) if p is not None else [label for _, label in REQUIRED]
            pct = percent_complete(p)
            contact = (p.contact if p is not None else None) or {}
            verified = u.status == AccountStatus.ACTIVE
            item_state = "verified" if verified else ("complete" if not missing else "incomplete")
            if state and state != "all" and state != item_state:
                continue
            out.append(CompanyOverviewOut(
                id=u.id, account_name=u.full_name, email=u.email, status=u.status.value, created_at=u.created_at,
                company_name=(p.company_name if p is not None else None) or (prof.institution if prof else None) or u.full_name,
                contact_name=contact.get("name") or u.full_name,
                contact_email=contact.get("email") or u.email,
                whatsapp=contact.get("whatsapp") or (prof.whatsapp if prof else None),
                phone=contact.get("phone") or (prof.phone if prof else None),
                percent=pct, missing=missing[:30], state=item_state,
                submitted_at=p.submitted_at if p is not None else None,
                last_contacted_at=p.last_contacted_at if p is not None else None,
                follow_up_note=p.follow_up_note if p is not None else None,
            ))
        return out

    async def follow_up(self, admin: User, company_id: uuid.UUID, data: FollowUpIn) -> list[CompanyOverviewOut]:
        owner = await self.users.get(company_id)
        if owner is None or owner.role != Role.COMPANY or owner.company_owner_id is not None:
            raise NotFound("Company not found.")
        p = await self._get_or_create(owner.id)
        if data.note is not None:
            p.follow_up_note = data.note or None
        if data.contacted:
            p.last_contacted_at = utcnow()
        log_action(self.session, admin, "company.follow_up", "user", owner.id,
                   f"Followed up {owner.full_name}" + (f": {data.note}" if data.note else ""))
        await self.session.commit()
        return await self.overview(None)

    async def assert_can_verify(self, company: User) -> None:
        """Called before an admin approves a company: the form and checklist must be complete."""
        if not settings.COMPANY_VERIFICATION_STRICT or company.role != Role.COMPANY or company.company_owner_id:
            return
        p = await self.session.get(CompanyProfile, company.id)
        if p is None or p.submitted_at is None:
            raise BadRequest("This company has not sent its company profile yet.")
        if missing_fields(p):
            raise BadRequest("The company profile is incomplete.")
        if not checklist_complete(p.verification or {}):
            raise BadRequest(
                "Complete the verification checklist first (registration, documents, letter, photos, call marked 'genuine')."
            )

    # ---------------- public (#32) ----------------
    async def _open_jobs(self, company_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
        if not company_ids:
            return {}
        stmt = (
            select(Opportunity.company_id, func.count())
            .where(Opportunity.company_id.in_(company_ids), *live_filter(today_local()))
            .group_by(Opportunity.company_id)
        )
        return {cid: int(n) for cid, n in (await self.session.execute(stmt)).all()}

    def _public_q(self):  # type: ignore[no-untyped-def]
        return (
            select(CompanyProfile, User)
            .join(User, User.id == CompanyProfile.user_id)
            .where(User.status == AccountStatus.ACTIVE, CompanyProfile.slug.is_not(None), CompanyProfile.submitted_at.is_not(None))
        )

    async def directory(self, q: str | None, field: str | None, city: str | None, internships: bool | None) -> list[CompanyCard]:
        stmt = self._public_q()
        if q:
            stmt = stmt.where(func.lower(CompanyProfile.company_name).contains(q.strip().lower()[:60]))
        if field:
            stmt = stmt.where(CompanyProfile.fields.any(field))
        if city:
            stmt = stmt.where(func.lower(CompanyProfile.city) == city.strip().lower())
        if internships:
            stmt = stmt.where(CompanyProfile.offers_internships.is_(True))
        rows = (await self.session.execute(stmt.order_by(CompanyProfile.company_name).limit(200))).all()
        jobs = await self._open_jobs([p.user_id for p, _ in rows])
        return [self._card(p, jobs.get(p.user_id, 0)) for p, _ in rows]

    def _card(self, p: CompanyProfile, open_jobs: int) -> CompanyCard:
        return CompanyCard(
            user_id=p.user_id, slug=p.slug or "", company_name=p.company_name or "", logo_id=p.logo_id, city=p.city,
            work_mode=p.work_mode, fields=p.fields, team_size=p.team_size, offers_internships=p.offers_internships,
            open_jobs=open_jobs,
        )

    async def public(self, slug: str, viewer: User | None) -> CompanyPublicOut:
        row = (await self.session.execute(self._public_q().where(CompanyProfile.slug == slug.lower()))).first()
        if row is None:
            raise NotFound("Company not found.")
        p, owner = row
        following = False
        if viewer:
            following = (await self.session.execute(
                select(Follow).where(Follow.follower_id == viewer.id, Follow.target_id == owner.id)
            )).first() is not None
        from app.services.reviews_hook import company_review_summary

        culture = dict(p.culture or {})
        return CompanyPublicOut(
            **self._card(p, (await self._open_jobs([owner.id])).get(owner.id, 0)).model_dump(),
            about=p.about, founded_year=p.founded_year, services=p.services, country=p.country,
            website=p.website, linkedin_page=p.linkedin_page, socials=p.socials or {}, hiring_roles=p.hiring_roles,
            office_photo_ids=p.office_photo_ids if p.show_office_photos else [], maps_url=p.maps_url, culture=culture,
            followers=await self._followers(owner.id), is_following=following,
            is_owner=bool(viewer and viewer.company_id == owner.id),
            reviews=await company_review_summary(self.session, owner.id),
        )

    async def brand_for(self, company_ids: set[uuid.UUID]) -> dict[uuid.UUID, tuple[str | None, uuid.UUID | None]]:
        """slug and logo of each company, for job cards (only verified, submitted profiles get a link)."""
        if not company_ids:
            return {}
        rows = (await self.session.execute(
            select(CompanyProfile.user_id, CompanyProfile.slug, CompanyProfile.logo_id, CompanyProfile.submitted_at)
            .where(CompanyProfile.user_id.in_(company_ids))
        )).all()
        return {uid: (slug if submitted else None, logo) for uid, slug, logo, submitted in rows}

    # ---------------- follows (#57, #74) ----------------
    async def follow(self, me: User, target_id: uuid.UUID, on: bool) -> dict[str, Any]:
        if target_id == me.id:
            raise BadRequest("You can't follow yourself.")
        target = await self.users.get(target_id)
        if target is None or target.status != AccountStatus.ACTIVE:
            raise NotFound("Not found.")
        if on:
            await self.session.execute(insert(Follow).values(follower_id=me.id, target_id=target.id).on_conflict_do_nothing())
        else:
            await self.session.execute(delete(Follow).where(Follow.follower_id == me.id, Follow.target_id == target.id))
        await self.session.commit()
        return {"following": on, "followers": await self._followers(target.id)}

    async def following(self, me: User) -> list[dict[str, Any]]:
        stmt = (
            select(User, CompanyProfile.slug, Profile.username)
            .join(Follow, Follow.target_id == User.id)
            .outerjoin(CompanyProfile, CompanyProfile.user_id == User.id)
            .outerjoin(Profile, Profile.user_id == User.id)
            .where(Follow.follower_id == me.id)
            .order_by(Follow.created_at.desc())
        )
        out = []
        for u, slug, username in (await self.session.execute(stmt)).all():
            link = f"/companies/{slug}" if slug else (f"/u/{username}" if username else None)
            out.append({"id": str(u.id), "name": u.full_name, "role": u.role.value, "link": link})
        return out

    # ---------------- #101 recruiters -> Fix List 2 #17 company team with roles and permissions ----------------
    def roles(self, owner: User) -> RolesService:
        return RolesService(self.session, "company", owner.id)

    @staticmethod
    def _member_out(r: User) -> RecruiterOut:
        return RecruiterOut(
            id=r.id, full_name=r.full_name, email=r.email, status=r.status.value, last_login_at=r.last_login_at,
            created_at=r.created_at, staff_role_id=r.staff_role_id, role_title=r.role_title,
            extra_permissions=r.extra_permissions, permissions=r.admin_permissions,
        )

    async def recruiters(self, user: User) -> list[RecruiterOut]:
        self._owner_only(user)
        rows = (await self.session.execute(
            select(User).where(User.company_owner_id == user.id).order_by(User.created_at)
        )).scalars().all()
        return [self._member_out(r) for r in rows]

    async def add_recruiter(self, user: User, data: RecruiterIn) -> list[RecruiterOut]:
        self._owner_only(user)
        count = (await self.session.execute(select(func.count()).where(User.company_owner_id == user.id))).scalar_one()
        if count >= 20:
            raise BadRequest("A company can have up to 20 team members.")
        if await self.users.get_by_email(data.email) is not None:
            raise Conflict("An account with this email already exists.")
        owner = (await self.session.execute(select(User).options(selectinload(User.profile)).where(User.id == user.id))).scalar_one()
        r = User(
            email=data.email, password_hash=hash_password(data.password), full_name=data.full_name,
            role=Role.COMPANY, status=owner.status, company_owner_id=owner.id,
        )
        self.session.add(r)
        await self.session.flush()
        await self.roles(owner).assign(r, data.role_name, data.role_permissions, data.permissions)
        op = owner.profile
        if op is not None:
            self.session.add(Profile(
                user_id=r.id, city=op.city, country=op.country, fields=list(op.fields), level=op.level,
                institution=op.institution, linkedin_url=op.linkedin_url, github_url=op.github_url,
                portfolio_url=op.portfolio_url, other_url=op.other_url, looking_for=list(op.looking_for),
            ))
        await self.session.commit()
        return await self.recruiters(user)

    async def _member(self, owner: User, member_id: uuid.UUID) -> User:
        r = await self.users.get(member_id)
        if r is None or r.company_owner_id != owner.id:
            raise NotFound("Team member not found.")
        return r

    async def update_recruiter(self, user: User, member_id: uuid.UUID, data: RecruiterUpdateIn) -> list[RecruiterOut]:
        self._owner_only(user)
        r = await self._member(user, member_id)
        await self.roles(user).assign(r, data.role_name, data.role_permissions, data.permissions)
        new_status = AccountStatus.SUSPENDED if data.status == "suspended" else user.status
        if new_status != r.status:
            r.status = new_status
            if new_status == AccountStatus.SUSPENDED:
                from app.repositories.token_repo import TokenRepository

                await TokenRepository(self.session).revoke_all_for_user(r.id)
        await self.session.commit()
        return await self.recruiters(user)

    async def remove_recruiter(self, user: User, recruiter_id: uuid.UUID) -> list[RecruiterOut]:
        self._owner_only(user)
        r = await self._member(user, recruiter_id)
        # Their posts stay with the company.
        from sqlalchemy import update

        await self.session.execute(update(Opportunity).where(Opportunity.posted_by == r.id).values(posted_by=user.id))
        await self.session.delete(r)
        await self.session.commit()
        return await self.recruiters(user)
