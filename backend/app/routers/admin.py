import uuid

from fastapi import APIRouter, Query, Response
from fastapi.responses import StreamingResponse

from app.core.clock import utcnow
from app.core.deps import (
    DB,
    AdminUser,
    AnnouncementsAdmin,
    CompaniesAdmin,
    ExportAdmin,
    Perm,
    SuperAdmin,
    ensure,
)
from app.core.permissions import catalog_out
from app.repositories.user_repo import UserRepository
from app.models.enums import AccountStatus, OpportunityStatus, ReportStatus, Role
from app.schemas.admin import (
    AdminStatsOut,
    AnnouncementIn,
    AnnouncementOut,
    UserStatusIn,
    VerifyUserIn,
)
from app.schemas.common import MessageOut, Page
from app.schemas.contact import ContactMessageOut, MessageHandledIn
from app.schemas.opportunity import (
    OpportunityUpdate,
    AdminOpportunityOut,
    AdminReportActionIn,
    AdminReportOut,
    AdminReviewIn,
)
from app.schemas.team import (
    AdminActionOut,
    AdminCreateIn,
    AdminOut,
    AdminPasswordIn,
    AdminUpdateIn,
    PermissionArea,
    RoleIn,
    RoleOut,
    BulkReviewIn,
    BulkReviewOut,
    InsightsOut,
)
from app.schemas.user import UserOut
from app.services.admin_service import AdminService
from app.services.team_service import TeamService

router = APIRouter(prefix="/admin", tags=["admin"])

# Fix List 2 #2: exact permissions for the routes below.
OppView = Perm("opportunities.view")
OppBulk = Perm("opportunities.bulk")
MsgView = Perm("messages.view")
MsgReply = Perm("messages.reply")
RepView = Perm("reports.view")
RepAct = Perm("reports.act")


@router.get("/queue")
async def queue(admin: AdminUser, db: DB) -> list[dict[str, object]]:
    """#107 everything waiting for review, as counts with links (only areas this admin may handle)."""
    from app.services.admin_ops_service import AdminOpsService

    return await AdminOpsService(db).queue(admin)


@router.get("/monthly-report")
async def monthly_report(
    _: AdminUser,
    db: DB,
    month: str | None = Query(default=None, pattern=r"^20[2-9][0-9]-(0[1-9]|1[0-2])$"),
) -> dict[str, object]:
    """#110 one month of numbers (members, jobs, events, community, growth) for the printable report page."""
    from app.services.admin_ops_service import AdminOpsService

    return await AdminOpsService(db).monthly(month)


@router.get("/stats", response_model=AdminStatsOut)
async def stats(_: AdminUser, db: DB) -> AdminStatsOut:
    return await AdminService(db).stats()


@router.get("/users", response_model=Page[UserOut])
async def list_users(
    admin: AdminUser,
    db: DB,
    q: str | None = Query(default=None, max_length=100),
    role: Role | None = Query(default=None),
    status: AccountStatus | None = Query(default=None),
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
) -> Page[UserOut]:
    # The company list is for whoever handles companies; everyone else needs "see members".
    ensure(admin, "companies.view" if role == Role.COMPANY else "members.view")
    return await AdminService(db).list_users(
        q=q, role=role, status=status, cursor=cursor, limit=limit
    )


@router.get("/users/export")
async def export_users(
    admin: ExportAdmin,
    db: DB,
    q: str | None = Query(default=None, max_length=100),
    role: Role | None = Query(default=None),
    status: AccountStatus | None = Query(default=None),
) -> StreamingResponse:
    """Streams a CSV in batches, so large member lists never load into memory at once."""
    filename = f"techfamilyhub-members-{utcnow():%Y-%m-%d}.csv"
    await AdminService(db).log_export(admin, q=q, role=role, status=status)
    return StreamingResponse(
        AdminService(db).export_users_csv(q=q, role=role, status=status),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.patch("/users/{user_id}/verify", response_model=UserOut)
async def verify_user(
    user_id: uuid.UUID, data: VerifyUserIn, admin: CompaniesAdmin, db: DB
) -> UserOut:
    ensure(admin, "companies.verify" if data.approve else "companies.reject")
    return await AdminService(db).verify_user(admin, user_id, data.approve)


@router.get("/opportunities", response_model=Page[AdminOpportunityOut])
async def list_opportunities(
    admin: OppView,
    db: DB,
    status: OpportunityStatus = Query(default=OpportunityStatus.PENDING),
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
) -> Page[AdminOpportunityOut]:
    return await AdminService(db).list_opportunities(status, cursor, limit)


@router.patch("/opportunities/{opportunity_id}", response_model=AdminOpportunityOut)
async def review_opportunity(
    opportunity_id: uuid.UUID, data: AdminReviewIn, admin: OppView, db: DB
) -> AdminOpportunityOut:
    ensure(admin, f"opportunities.{data.action}")
    return await AdminService(db).review_opportunity(admin, opportunity_id, data)


@router.get("/opportunities/export")
async def export_opportunities(
    admin: Perm("opportunities.export"),  # type: ignore[valid-type]
    db: DB,
    status: OpportunityStatus | None = Query(default=None),
) -> StreamingResponse:
    """Fix List 2 #2: the opportunities list as a CSV file."""
    filename = f"techfamilyhub-opportunities-{utcnow():%Y-%m-%d}.csv"
    return StreamingResponse(
        AdminService(db).export_opportunities_csv(status),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.put("/opportunities/{opportunity_id}", response_model=AdminOpportunityOut)
async def edit_opportunity(
    opportunity_id: uuid.UUID, data: OpportunityUpdate, admin: Perm("opportunities.edit"), db: DB  # type: ignore[valid-type]
) -> AdminOpportunityOut:
    """Fix List 2 #2: an admin corrects a post; its status stays the same."""
    return await AdminService(db).edit_opportunity(admin, opportunity_id, data)


@router.delete("/opportunities/{opportunity_id}", status_code=204)
async def delete_opportunity(
    opportunity_id: uuid.UUID, admin: Perm("opportunities.delete"), db: DB  # type: ignore[valid-type]
) -> Response:
    await AdminService(db).delete_opportunity(admin, opportunity_id)
    return Response(status_code=204)


@router.get("/messages", response_model=Page[ContactMessageOut])
async def list_messages(
    admin: MsgView,
    db: DB,
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
) -> Page[ContactMessageOut]:
    return await AdminService(db).list_messages(cursor, limit)


@router.patch("/messages/{message_id}", response_model=ContactMessageOut)
async def set_message_handled(
    message_id: uuid.UUID, data: MessageHandledIn, admin: MsgReply, db: DB
) -> ContactMessageOut:
    """#8: mark a contact message handled (or not)."""
    return await AdminService(db).set_message_handled(admin, message_id, data.handled)


@router.patch("/users/{user_id}/status", response_model=UserOut)
async def set_user_status(
    user_id: uuid.UUID, data: UserStatusIn, admin: AdminUser, db: DB
) -> UserOut:
    """#21: suspend a member (ends their sessions) or reactivate a suspended one."""
    target = await UserRepository(db).get(user_id)
    if target is not None and target.role == Role.COMPANY:
        ensure(admin, "companies.suspend")
    else:
        ensure(admin, "members.suspend" if data.status == "suspended" else "members.reactivate")
    return await AdminService(db).set_user_status(admin, user_id, data.status)


@router.get("/reports", response_model=Page[AdminReportOut])
async def list_reports(
    admin: RepView,
    db: DB,
    status: ReportStatus = Query(default=ReportStatus.OPEN),
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
) -> Page[AdminReportOut]:
    return await AdminService(db).list_reports(status, cursor, limit)


@router.patch("/reports/{report_id}", response_model=AdminReportOut)
async def act_on_report(
    report_id: uuid.UUID, data: AdminReportActionIn, admin: RepAct, db: DB
) -> AdminReportOut:
    """#19: dismiss the report, remove the job, or remove the job and suspend whoever posted it."""
    return await AdminService(db).act_on_report(admin, report_id, data)


@router.get("/announcements", response_model=list[AnnouncementOut])
async def list_announcements(
    admin: AnnouncementsAdmin, db: DB
) -> list[AnnouncementOut]:
    return await AdminService(db).list_announcements()


@router.post("/announcements", response_model=AnnouncementOut, status_code=201)
async def create_announcement(
    data: AnnouncementIn, admin: AnnouncementsAdmin, db: DB
) -> AnnouncementOut:
    """#21: site-wide announcement bar. Fix List 2 #9: up to five run together in the news ticker."""
    return await AdminService(db).create_announcement(admin, data)


@router.patch("/announcements/{announcement_id}", response_model=AnnouncementOut)
async def update_announcement(
    announcement_id: uuid.UUID, data: AnnouncementIn, admin: AnnouncementsAdmin, db: DB
) -> AnnouncementOut:
    return await AdminService(db).update_announcement(admin, announcement_id, data)


@router.delete("/announcements/{announcement_id}", status_code=204)
async def delete_announcement(
    announcement_id: uuid.UUID, admin: AnnouncementsAdmin, db: DB
) -> Response:
    await AdminService(db).delete_announcement(admin, announcement_id)
    return Response(status_code=204)


# ---- Phase 2: bulk actions (#112), insights (#21), admin team (#9), audit log (#108) ----


@router.post("/opportunities/bulk", response_model=BulkReviewOut)
async def bulk_review(
    data: BulkReviewIn, admin: OppBulk, db: DB
) -> BulkReviewOut:
    """Approve or reject up to 50 posts at once. Posts not in a matching state are skipped."""
    ensure(admin, f"opportunities.{data.action}")
    return await AdminService(db).bulk_review(admin, data)


@router.get("/insights", response_model=InsightsOut)
async def insights(_: AdminUser, db: DB) -> InsightsOut:
    """Numbers for the admin graphs: joins per day (30 days), top cities and fields, posts by type."""
    return await TeamService(db).insights()


# ---- Fix List 2 #2: roles and permissions (Super Admin only) ----


@router.get("/permission-catalog", response_model=list[PermissionArea])
async def permission_catalog(_: AdminUser) -> list[dict[str, object]]:
    """Every permission an admin-team role can give, grouped by area."""
    return catalog_out("admin")


@router.get("/roles", response_model=list[RoleOut])
async def list_roles(_: SuperAdmin, db: DB) -> list[RoleOut]:
    return await TeamService(db).list_roles()


@router.post("/roles", response_model=list[RoleOut], status_code=201)
async def create_role(data: RoleIn, admin: SuperAdmin, db: DB) -> list[RoleOut]:
    return await TeamService(db).create_role(admin, data)


@router.patch("/roles/{role_id}", response_model=list[RoleOut])
async def update_role(role_id: uuid.UUID, data: RoleIn, admin: SuperAdmin, db: DB) -> list[RoleOut]:
    """Changing a role changes everyone who has it."""
    return await TeamService(db).update_role(admin, role_id, data)


@router.delete("/roles/{role_id}", response_model=list[RoleOut])
async def delete_role(role_id: uuid.UUID, admin: SuperAdmin, db: DB) -> list[RoleOut]:
    return await TeamService(db).delete_role(admin, role_id)


@router.get("/admins", response_model=list[AdminOut])
async def list_admins(_: SuperAdmin, db: DB) -> list[AdminOut]:
    return await TeamService(db).list_admins()


@router.post("/admins", response_model=AdminOut, status_code=201)
async def create_admin(data: AdminCreateIn, admin: SuperAdmin, db: DB) -> AdminOut:
    """Fix List 2 #2: the Super Admin adds a team member (admin, manager, salesman...) with a role name he types
    or picks, and optional extra permissions."""
    return await TeamService(db).create_admin(admin, data)


@router.patch("/admins/{admin_id}", response_model=AdminOut)
async def update_admin(
    admin_id: uuid.UUID, data: AdminUpdateIn, admin: SuperAdmin, db: DB
) -> AdminOut:
    return await TeamService(db).update_admin(admin, admin_id, data)


@router.post("/admins/{admin_id}/password", response_model=MessageOut)
async def reset_admin_password(
    admin_id: uuid.UUID, data: AdminPasswordIn, admin: SuperAdmin, db: DB
) -> MessageOut:
    await TeamService(db).reset_admin_password(admin, admin_id, data.password)
    return MessageOut(message="Password changed. They have been logged out everywhere.")


@router.delete("/admins/{admin_id}", status_code=204)
async def remove_admin(admin_id: uuid.UUID, admin: SuperAdmin, db: DB) -> Response:
    await TeamService(db).remove_admin(admin, admin_id)
    return Response(status_code=204)


@router.get("/activity", response_model=Page[AdminActionOut])
async def activity(
    _: SuperAdmin,
    db: DB,
    admin_id: uuid.UUID | None = Query(default=None),
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
) -> Page[AdminActionOut]:
    """#108: who did what in the admin panel, newest first."""
    return await TeamService(db).list_actions(admin_id, cursor, limit)
