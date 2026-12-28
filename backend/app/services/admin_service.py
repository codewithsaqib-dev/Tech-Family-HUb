import csv
import io
import uuid
from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import today_local, utcnow
from app.core.errors import BadRequest, NotFound
from app.core.pagination import clamp_limit, encode_cursor
from app.models import Announcement, User
from app.models.announcement import MAX_ACTIVE
from app.models.enums import AccountStatus, OpportunityStatus, ReportStatus, Role
from app.repositories.announcement_repo import AnnouncementRepository
from app.repositories.contact_repo import ContactRepository
from app.repositories.opportunity_repo import OpportunityRepository
from app.repositories.report_repo import ReportRepository
from app.repositories.token_repo import TokenRepository
from app.repositories.user_repo import UserRepository
from app.schemas.admin import AdminStatsOut, AnnouncementIn, AnnouncementOut
from app.schemas.common import Page
from app.schemas.contact import ContactMessageOut
from app.schemas.opportunity import (
    OpportunityUpdate,
    AdminOpportunityOut,
    AdminReportActionIn,
    AdminReportOut,
    AdminReviewIn,
    OwnedOpportunityOut,
)
from app.schemas.team import BulkReviewIn, BulkReviewOut
from app.schemas.user import UserOut, UserSummary
from app.services.audit import log_action

CSV_COLUMNS = [
    "full_name",
    "email",
    "role",
    "status",
    "whatsapp",
    "phone",
    "city",
    "institution",
    "fields",
    "level",
    "linkedin_url",
    "github_url",
    "portfolio_url",
    "other_url",
    "looking_for",
    "created_at",
]


def _csv_safe(value: object) -> str:
    """Stops spreadsheet formula injection (=, +, -, @ at the start of a cell)."""
    text = "" if value is None else str(value)
    return f"'{text}" if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


def _to_admin_out(o, open_reports: int = 0) -> AdminOpportunityOut:  # type: ignore[no-untyped-def]
    base = OwnedOpportunityOut.model_validate(o).model_dump()
    return AdminOpportunityOut(
        **base,
        posted_by=UserSummary.model_validate(o.poster),
        flag_reason=o.flag_reason,
        open_reports=open_reports,
    )


class AdminService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.tokens = TokenRepository(session)
        self.opportunities = OpportunityRepository(session)
        self.messages = ContactRepository(session)
        self.reports = ReportRepository(session)
        self.announcements = AnnouncementRepository(session)

    async def stats(self) -> AdminStatsOut:
        # Cheap housekeeping on every dashboard visit, on top of the hourly background run.
        if await self.opportunities.expire_past_deadline(today_local()):
            await self.session.commit()
        return AdminStatsOut(
            members=await self.users.count_members(),
            members_by_role=await self.users.count_by_role(),
            pending_opportunities=await self.opportunities.count_by_status(
                OpportunityStatus.PENDING
            ),
            approved_opportunities=await self.opportunities.count_by_status(
                OpportunityStatus.APPROVED
            ),
            pending_companies=await self.users.count_pending_verification(),
            messages=await self.messages.count(),
            unhandled_messages=await self.messages.count_unhandled(),
            open_reports=await self.reports.count_open(),
        )

    async def list_users(
        self,
        *,
        q: str | None,
        role: Role | None,
        status: AccountStatus | None,
        cursor: str | None,
        limit: int | None,
    ) -> Page[UserOut]:
        n = clamp_limit(limit)
        rows, has_more = await self.users.list_page(
            q=_clean(q), role=role, status=status, cursor=cursor, limit=n
        )
        next_cursor = (
            encode_cursor(rows[-1].created_at, rows[-1].id)
            if has_more and rows
            else None
        )
        return Page[UserOut](
            items=[UserOut.model_validate(u) for u in rows], next_cursor=next_cursor
        )

    async def export_users_csv(
        self, *, q: str | None, role: Role | None, status: AccountStatus | None
    ) -> AsyncIterator[str]:
        buffer = io.StringIO()
        writer = csv.writer(buffer)

        def flush() -> str:
            text = buffer.getvalue()
            buffer.seek(0)
            buffer.truncate(0)
            return text

        writer.writerow(CSV_COLUMNS)
        yield "﻿" + flush()  # BOM so Excel opens UTF-8 names correctly
        async for u in self.users.iter_filtered(q=_clean(q), role=role, status=status):
            p = u.profile
            writer.writerow(
                [
                    _csv_safe(u.full_name),
                    _csv_safe(u.email),
                    u.role.value,
                    u.status.value,
                    _csv_safe(p.whatsapp if p else ""),
                    _csv_safe(p.phone if p and p.phone else ""),
                    _csv_safe(p.city if p else ""),
                    _csv_safe(p.institution if p else ""),
                    ";".join(p.fields) if p else "",
                    p.level.value if p and p.level else "",
                    _csv_safe(p.linkedin_url if p else ""),
                    _csv_safe(p.github_url if p else ""),
                    _csv_safe(p.portfolio_url if p else ""),
                    _csv_safe(p.other_url if p else ""),
                    ";".join(p.looking_for) if p else "",
                    u.created_at.isoformat(),
                ]
            )
            yield flush()

    async def log_export(
        self,
        admin: User,
        *,
        q: str | None,
        role: Role | None,
        status: AccountStatus | None,
    ) -> None:
        filters = (
            ", ".join(
                f"{k}={v}"
                for k, v in (("search", q), ("role", role), ("status", status))
                if v
            )
            or "all"
        )
        log_action(
            self.session,
            admin,
            "members.export",
            "user",
            None,
            f"Downloaded the members CSV ({filters})",
        )
        await self.session.commit()

    async def verify_user(
        self, admin: User, user_id: uuid.UUID, approve: bool
    ) -> UserOut:
        user = await self.users.get(user_id)
        if user is None:
            raise NotFound("User not found.")
        if user.role == Role.ADMIN:
            raise BadRequest("Admin accounts cannot be changed here.")
        if approve:
            from app.services.company_service import CompanyService

            await CompanyService(self.session).assert_can_verify(user)
        user.status = AccountStatus.ACTIVE if approve else AccountStatus.REJECTED
        # #101: the company's recruiter accounts follow the owner.
        from sqlalchemy import update as sa_update

        await self.session.execute(
            sa_update(User).where(User.company_owner_id == user.id).values(status=user.status)
        )
        from app.services.notify import add_notification

        add_notification(
            self.session, user.id, "account_verified" if approve else "account_rejected",
            "Your account is verified. You can post opportunities now." if approve else "Your account was not approved.",
            None, "/dashboard/company" if user.role == Role.COMPANY else "/dashboard",
        )
        if not approve:
            await self.tokens.revoke_all_for_user(user.id)
        log_action(
            self.session,
            admin,
            "company.approve" if approve else "company.reject",
            "user",
            user.id,
            f"{'Approved' if approve else 'Rejected'} account {user.full_name} ({user.email})",
        )
        await self.session.commit()
        return UserOut.model_validate(await self.users.get(user_id))

    async def list_opportunities(
        self, status: OpportunityStatus, cursor: str | None, limit: int | None
    ) -> Page[AdminOpportunityOut]:
        n = clamp_limit(limit)
        rows, has_more = await self.opportunities.list_by_status(
            status, cursor=cursor, limit=n
        )
        next_cursor = (
            encode_cursor(rows[-1].created_at, rows[-1].id)
            if has_more and rows
            else None
        )
        counts = await self.reports.open_counts(o.id for o in rows)
        items = [_to_admin_out(o, counts.get(o.id, 0)) for o in rows]
        return Page[AdminOpportunityOut](items=items, next_cursor=next_cursor)

    async def review_opportunity(
        self, admin: User, opportunity_id: uuid.UUID, data: AdminReviewIn
    ) -> AdminOpportunityOut:
        o = await self.opportunities.get(opportunity_id, with_poster=True)
        if o is None:
            raise NotFound("Opportunity not found.")
        o.reviewed_at = utcnow()
        if data.action == "approve":
            o.status = OpportunityStatus.APPROVED
            o.approved_by = admin.id
            o.reject_reason = None
            o.flag_reason = None
        else:
            o.status = OpportunityStatus.REJECTED
            o.approved_by = None
            o.reject_reason = data.reason
        from app.services.opportunity_events import on_decided

        await on_decided(self.session, o, data.action == "approve")
        log_action(
            self.session,
            admin,
            f"opportunity.{data.action}",
            "opportunity",
            o.id,
            f'{"Approved" if data.action == "approve" else "Rejected"} "{o.title}" ({o.company_name})'
            + (f": {data.reason}" if data.action == "reject" and data.reason else ""),
        )
        await self.session.commit()
        return _to_admin_out(o, await self.reports.count_open_for(o.id))

    # ---- Fix List 2 #2: the rest of the opportunity permissions (edit, delete, export) ----
    async def edit_opportunity(self, admin: User, opportunity_id: uuid.UUID, data: OpportunityUpdate) -> AdminOpportunityOut:
        """An admin corrects a post (typo, wrong link). Its status stays as it is."""
        o = await self.opportunities.get(opportunity_id, with_poster=True)
        if o is None:
            raise NotFound("Opportunity not found.")
        for key, value in data.model_dump(exclude={"website", "confirm_duplicate"}).items():
            setattr(o, key, value)
        log_action(self.session, admin, "opportunity.edit", "opportunity", o.id, f'Edited "{o.title}" ({o.company_name})')
        await self.session.commit()
        o = await self.opportunities.get(opportunity_id, with_poster=True)
        assert o is not None
        return _to_admin_out(o, await self.reports.count_open_for(o.id))

    async def delete_opportunity(self, admin: User, opportunity_id: uuid.UUID) -> None:
        o = await self.opportunities.get(opportunity_id, with_poster=False)
        if o is None:
            raise NotFound("Opportunity not found.")
        log_action(self.session, admin, "opportunity.delete", "opportunity", o.id, f'Deleted "{o.title}" ({o.company_name})')
        await self.session.delete(o)
        await self.session.commit()

    async def export_opportunities_csv(self, status: OpportunityStatus | None) -> AsyncIterator[str]:
        from sqlalchemy import select

        from app.models import Opportunity

        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(["Title", "Company", "Type", "Field", "Level", "Location", "Work mode", "Status", "Deadline",
                         "Apply link", "Contact person", "Contact email", "Posted"])
        yield "\ufeff" + buffer.getvalue()
        buffer.seek(0)
        buffer.truncate(0)
        stmt = select(Opportunity).order_by(Opportunity.created_at.desc())
        if status is not None:
            stmt = stmt.where(Opportunity.status == status)
        for o in (await self.session.execute(stmt.limit(20000))).scalars():
            writer.writerow([
                _csv_safe(o.title), _csv_safe(o.company_name), o.type.value, o.field.value, o.level or "",
                _csv_safe(o.location), o.work_mode, o.status.value, o.deadline.isoformat() if o.deadline else "",
                _csv_safe(o.apply_link), _csv_safe(o.contact_person), _csv_safe(o.contact_email), o.created_at.isoformat(),
            ])
            yield buffer.getvalue()
            buffer.seek(0)
            buffer.truncate(0)

    async def bulk_review(self, admin: User, data: BulkReviewIn) -> BulkReviewOut:
        """#112: approve or reject many pending/approved posts at once. Each one is logged."""
        updated = skipped = 0
        now = utcnow()
        for oid in dict.fromkeys(data.ids):
            o = await self.opportunities.get(oid, with_poster=False)
            allowed = (
                (OpportunityStatus.PENDING, OpportunityStatus.REJECTED)
                if data.action == "approve"
                else (OpportunityStatus.PENDING, OpportunityStatus.APPROVED)
            )
            if o is None or o.status not in allowed:
                skipped += 1
                continue
            o.reviewed_at = now
            if data.action == "approve":
                o.status, o.approved_by, o.reject_reason, o.flag_reason = (
                    OpportunityStatus.APPROVED,
                    admin.id,
                    None,
                    None,
                )
            else:
                o.status, o.approved_by, o.reject_reason = (
                    OpportunityStatus.REJECTED,
                    None,
                    data.reason,
                )
            log_action(
                self.session,
                admin,
                f"opportunity.{data.action}",
                "opportunity",
                o.id,
                f'{"Approved" if data.action == "approve" else "Rejected"} "{o.title}" ({o.company_name}) [bulk]',
            )
            from app.services.opportunity_events import on_decided

            await on_decided(self.session, o, data.action == "approve")
            updated += 1
        await self.session.commit()
        return BulkReviewOut(updated=updated, skipped=skipped)

    async def list_messages(
        self, cursor: str | None, limit: int | None
    ) -> Page[ContactMessageOut]:
        n = clamp_limit(limit)
        rows, has_more = await self.messages.list_page(cursor=cursor, limit=n)
        next_cursor = (
            encode_cursor(rows[-1].created_at, rows[-1].id)
            if has_more and rows
            else None
        )
        return Page[ContactMessageOut](
            items=[ContactMessageOut.model_validate(m) for m in rows],
            next_cursor=next_cursor,
        )

    async def set_message_handled(
        self, admin: User, message_id: uuid.UUID, handled: bool
    ) -> ContactMessageOut:
        m = await self.messages.get(message_id)
        if m is None:
            raise NotFound("Message not found.")
        m.handled = handled
        log_action(
            self.session,
            admin,
            "message.handled" if handled else "message.unhandled",
            "message",
            m.id,
            f'Marked message "{m.subject}" from {m.name} as {"handled" if handled else "not handled"}',
        )
        await self.session.commit()
        return ContactMessageOut.model_validate(m)

    async def set_user_status(
        self, admin: User, user_id: uuid.UUID, status: str
    ) -> UserOut:
        """#21: suspend or reactivate a member. Suspending ends all their sessions."""
        user = await self.users.get(user_id)
        if user is None:
            raise NotFound("User not found.")
        if user.role == Role.ADMIN or user.id == admin.id:
            raise BadRequest("Admin accounts cannot be suspended here.")
        if status == "suspended":
            user.status = AccountStatus.SUSPENDED
            await self.tokens.revoke_all_for_user(user.id)
        else:
            if user.status != AccountStatus.SUSPENDED:
                raise BadRequest("Only suspended accounts can be reactivated here.")
            user.status = AccountStatus.ACTIVE
        log_action(
            self.session,
            admin,
            f"member.{'suspend' if status == 'suspended' else 'reactivate'}",
            "user",
            user.id,
            f"{'Suspended' if status == 'suspended' else 'Reactivated'} {user.full_name} ({user.email})",
        )
        await self.session.commit()
        return UserOut.model_validate(await self.users.get(user_id))

    # ---- Reports (#19) ----

    async def list_reports(
        self, status: ReportStatus, cursor: str | None, limit: int | None
    ) -> Page[AdminReportOut]:
        n = clamp_limit(limit)
        rows, has_more = await self.reports.list_page(status, cursor=cursor, limit=n)
        counts = await self.reports.open_counts({r.opportunity_id for r in rows})
        items = [self._report_out(r, counts.get(r.opportunity_id, 0)) for r in rows]
        next_cursor = (
            encode_cursor(rows[-1].created_at, rows[-1].id)
            if has_more and rows
            else None
        )
        return Page[AdminReportOut](items=items, next_cursor=next_cursor)

    async def act_on_report(
        self, admin: User, report_id: uuid.UUID, data: AdminReportActionIn
    ) -> AdminReportOut:
        report = await self.reports.get(report_id)
        if report is None:
            raise NotFound("Report not found.")
        o = report.opportunity
        now = utcnow()
        if data.action == "dismiss":
            report.status = ReportStatus.DISMISSED
            report.resolved_by, report.resolved_at = admin.id, now
        else:
            # Removing the job settles every open report on it.
            o.status = OpportunityStatus.REJECTED
            o.reject_reason = (
                "Removed after member reports (fake, scam or wrong information)."
            )
            o.approved_by = None
            o.reviewed_at = now
            for r in await self.reports.open_for_opportunity(o.id):
                r.status = ReportStatus.ACTION_TAKEN
                r.resolved_by, r.resolved_at = admin.id, now
            if data.action == "block_poster" and o.poster.role != Role.ADMIN:
                o.poster.status = AccountStatus.SUSPENDED
                await self.tokens.revoke_all_for_user(o.poster.id)
        summaries = {
            "dismiss": f'Dismissed a report on "{o.title}"',
            "remove_job": f'Removed "{o.title}" after reports',
            "block_poster": f'Removed "{o.title}" after reports and suspended {o.poster.full_name}',
        }
        log_action(
            self.session,
            admin,
            f"report.{data.action}",
            "report",
            report.id,
            summaries[data.action],
        )
        await self.session.commit()
        return self._report_out(report, await self.reports.count_open_for(o.id))

    @staticmethod
    def _report_out(r, open_for_job: int) -> AdminReportOut:  # type: ignore[no-untyped-def]
        return AdminReportOut(
            id=r.id,
            reason=r.reason,
            details=r.details,
            status=r.status,
            created_at=r.created_at,
            opportunity=OwnedOpportunityOut.model_validate(r.opportunity),
            reporter=UserSummary.model_validate(r.reporter),
            poster=UserSummary.model_validate(r.opportunity.poster),
            reports_for_job=open_for_job,
        )

    # ---- Announcement bar (#21) ----

    async def list_announcements(self) -> list[AnnouncementOut]:
        return [
            AnnouncementOut.model_validate(a) for a in await self.announcements.recent()
        ]

    async def create_announcement(
        self, admin: User, data: AnnouncementIn
    ) -> AnnouncementOut:
        if data.is_active and await self.announcements.count_active() >= MAX_ACTIVE:
            raise BadRequest(f"Up to {MAX_ACTIVE} announcements can run at once. Hide one first.")
        a = Announcement(
            message=data.message,
            link=data.link,
            is_active=data.is_active,
            created_by=admin.id,
        )
        self.announcements.add(a)
        await self.session.flush()
        log_action(
            self.session,
            admin,
            "announcement.create",
            "announcement",
            a.id,
            f"Announcement: {data.message}",
        )
        await self.session.commit()
        return AnnouncementOut.model_validate(a)

    async def update_announcement(
        self, admin: User, announcement_id: uuid.UUID, data: AnnouncementIn
    ) -> AnnouncementOut:
        a = await self.announcements.get(announcement_id)
        if a is None:
            raise NotFound("Announcement not found.")
        if data.is_active and not a.is_active and await self.announcements.count_active(except_id=a.id) >= MAX_ACTIVE:
            raise BadRequest(f"Up to {MAX_ACTIVE} announcements can run at once. Hide one first.")
        a.message, a.link, a.is_active = data.message, data.link, data.is_active
        log_action(
            self.session,
            admin,
            "announcement.update",
            "announcement",
            a.id,
            f"{'Showing' if data.is_active else 'Hid'} announcement: {data.message}",
        )
        await self.session.commit()
        await self.session.refresh(a)
        return AnnouncementOut.model_validate(a)

    async def delete_announcement(
        self, admin: User, announcement_id: uuid.UUID
    ) -> None:
        a = await self.announcements.get(announcement_id)
        if a is None:
            raise NotFound("Announcement not found.")
        log_action(
            self.session,
            admin,
            "announcement.delete",
            "announcement",
            a.id,
            f"Deleted announcement: {a.message}",
        )
        await self.announcements.delete(a)
        await self.session.commit()


def _clean(q: str | None) -> str | None:
    return (q or "").strip()[:100] or None
