import uuid

from fastapi import APIRouter, Query, status

from app.core.deps import DB, CompaniesAdmin, CurrentUser, OptionalUser, Perm

CompaniesVerify = Perm("companies.verify")
Watchlist = Perm("companies.watchlist")
FollowUp = Perm("companies.follow_up")
from app.models.enums import FieldKey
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
from app.core.permissions import catalog_out
from app.schemas.team import PermissionArea, RoleIn, RoleOut
from app.services.company_service import CompanyService

router = APIRouter(tags=["companies"])


# ---- the company's own profile (#40) ----
@router.get("/company/profile", response_model=CompanyProfileOut)
async def my_company(user: CurrentUser, db: DB) -> CompanyProfileOut:
    return await CompanyService(db).mine(user)


@router.patch("/company/profile", response_model=CompanyProfileOut)
async def update_company(data: CompanyProfilePatch, user: CurrentUser, db: DB) -> CompanyProfileOut:
    return await CompanyService(db).update(user, data)


@router.post("/company/profile/submit", response_model=CompanyProfileOut)
async def submit_company(user: CurrentUser, db: DB) -> CompanyProfileOut:
    """Send the finished form to the admins for verification."""
    return await CompanyService(db).submit(user)


# ---- #101 recruiters ----
@router.get("/company/recruiters", response_model=list[RecruiterOut])
async def recruiters(user: CurrentUser, db: DB) -> list[RecruiterOut]:
    return await CompanyService(db).recruiters(user)


@router.post("/company/recruiters", response_model=list[RecruiterOut], status_code=status.HTTP_201_CREATED)
async def add_recruiter(data: RecruiterIn, user: CurrentUser, db: DB) -> list[RecruiterOut]:
    return await CompanyService(db).add_recruiter(user, data)


@router.patch("/company/recruiters/{recruiter_id}", response_model=list[RecruiterOut])
async def update_recruiter(recruiter_id: uuid.UUID, data: RecruiterUpdateIn, user: CurrentUser, db: DB) -> list[RecruiterOut]:
    """Fix List 2 #17: change a team member's role, extra permissions or status (company owner only)."""
    return await CompanyService(db).update_recruiter(user, recruiter_id, data)


# ---- Fix List 2 #17: the company's own roles (company owner only) ----
@router.get("/company/permission-catalog", response_model=list[PermissionArea])
async def company_catalog(user: CurrentUser) -> list[dict[str, object]]:
    return catalog_out("company")


@router.get("/company/roles", response_model=list[RoleOut])
async def company_roles(user: CurrentUser, db: DB) -> list[RoleOut]:
    svc = CompanyService(db)
    svc._owner_only(user)
    return await svc.roles(user).list_roles()


@router.post("/company/roles", response_model=list[RoleOut], status_code=status.HTTP_201_CREATED)
async def company_role_add(data: RoleIn, user: CurrentUser, db: DB) -> list[RoleOut]:
    svc = CompanyService(db)
    svc._owner_only(user)
    return await svc.roles(user).create_role(user, data)


@router.patch("/company/roles/{role_id}", response_model=list[RoleOut])
async def company_role_update(role_id: uuid.UUID, data: RoleIn, user: CurrentUser, db: DB) -> list[RoleOut]:
    svc = CompanyService(db)
    svc._owner_only(user)
    return await svc.roles(user).update_role(user, role_id, data)


@router.delete("/company/roles/{role_id}", response_model=list[RoleOut])
async def company_role_delete(role_id: uuid.UUID, user: CurrentUser, db: DB) -> list[RoleOut]:
    svc = CompanyService(db)
    svc._owner_only(user)
    return await svc.roles(user).delete_role(user, role_id)


@router.delete("/company/recruiters/{recruiter_id}", response_model=list[RecruiterOut])
async def remove_recruiter(recruiter_id: uuid.UUID, user: CurrentUser, db: DB) -> list[RecruiterOut]:
    return await CompanyService(db).remove_recruiter(user, recruiter_id)


# ---- public company pages (#32) ----
@router.get("/companies", response_model=list[CompanyCard])
async def companies(
    db: DB,
    q: str | None = Query(default=None, max_length=60),
    field: FieldKey | None = None,
    city: str | None = Query(default=None, max_length=80),
    internships: bool | None = None,
) -> list[CompanyCard]:
    return await CompanyService(db).directory(q, field.value if field else None, city, internships)


@router.get("/companies/{slug}", response_model=CompanyPublicOut)
async def company_page(slug: str, viewer: OptionalUser, db: DB) -> CompanyPublicOut:
    return await CompanyService(db).public(slug, viewer)


# ---- #57 / #74 follow a company or member ----
@router.post("/follow/{target_id}")
async def follow(target_id: uuid.UUID, user: CurrentUser, db: DB, on: bool = True) -> dict[str, object]:
    return await CompanyService(db).follow(user, target_id, on)


@router.get("/following")
async def following(user: CurrentUser, db: DB) -> list[dict[str, object]]:
    return await CompanyService(db).following(user)


# ---- admin: company verification (#40) and watch list (#131) ----
@router.get("/admin/companies/overview", response_model=list[CompanyOverviewOut])
async def companies_overview(
    admin: CompaniesAdmin, db: DB, state: str | None = Query(default=None, pattern="^(all|incomplete|complete|verified)$")
) -> list[CompanyOverviewOut]:
    """Fix List 2 #18: every company with its percentage, contact person and what is missing."""
    return await CompanyService(db).overview(state)


@router.patch("/admin/companies/{company_id}/follow-up", response_model=list[CompanyOverviewOut])
async def company_follow_up(company_id: uuid.UUID, data: FollowUpIn, admin: FollowUp, db: DB) -> list[CompanyOverviewOut]:
    """Fix List 2 #18: a note, and "contacted today", for a company that has not finished its profile."""
    return await CompanyService(db).follow_up(admin, company_id, data)


@router.get("/admin/companies/{company_id}/profile", response_model=AdminCompanyOut)
async def admin_company(company_id: uuid.UUID, admin: CompaniesAdmin, db: DB) -> AdminCompanyOut:
    return await CompanyService(db).admin_get(company_id)


@router.patch("/admin/companies/{company_id}/verification", response_model=AdminCompanyOut)
async def admin_checklist(company_id: uuid.UUID, data: VerificationIn, admin: CompaniesVerify, db: DB) -> AdminCompanyOut:
    return await CompanyService(db).admin_checklist(admin, company_id, data)


@router.get("/admin/watchlist", response_model=list[WatchlistOut])
async def watchlist(admin: Watchlist, db: DB) -> list[WatchlistOut]:
    return await CompanyService(db).watchlist()


@router.post("/admin/watchlist", response_model=list[WatchlistOut], status_code=status.HTTP_201_CREATED)
async def watchlist_add(data: WatchlistIn, admin: Watchlist, db: DB) -> list[WatchlistOut]:
    return await CompanyService(db).watchlist_add(admin, data)


@router.delete("/admin/watchlist/{entry_id}", response_model=list[WatchlistOut])
async def watchlist_remove(entry_id: uuid.UUID, admin: Watchlist, db: DB) -> list[WatchlistOut]:
    return await CompanyService(db).watchlist_remove(admin, entry_id)

