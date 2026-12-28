"""Fix List 2 new features: #21 scam checker, #22 CV review, #23 interview experiences, #24 internship
certificates, #25 university leaderboard, #26 daily streak, #27 events map."""

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status

from app.core.deps import DB, CommunityAdmin, CurrentUser, OptionalUser, Perm
from app.core.rate_limit import rate_limit
from app.models.enums import FieldKey
from app.schemas.common import APIModel, MessageOut
from app.schemas.phase4 import (
    CvReviewOut,
    EventPin,
    InternshipCertIn,
    InternshipCertOut,
    InterviewIn,
    InterviewModerateIn,
    InterviewOut,
    ScamCheckIn,
    ScamCheckOut,
    ScamReportIn,
    StreakOut,
    UniversityBoardOut,
)
from app.services import phase4_service as svc

router = APIRouter(tags=["fix-list-2"])
Moderate = Perm("community.moderate")


# ---- #21 job scam checker ----
@router.post("/scam-check", response_model=ScamCheckOut, dependencies=[Depends(rate_limit("scam_check", 30, 3600))])
async def scam_check(data: ScamCheckIn) -> ScamCheckOut:
    """Paste a job message or link from WhatsApp, Facebook or email: looks risky / be careful / nothing found."""
    return svc.scam_check(data)


@router.post("/scam-check/report", response_model=MessageOut, dependencies=[Depends(rate_limit("scam_report", 10, 3600))])
async def scam_report(data: ScamReportIn, user: CurrentUser, db: DB) -> MessageOut:
    await svc.scam_report(db, user, data)
    return MessageOut(message="Thank you. Our team will check it and warn other members if it is a scam.")


# ---- #22 CV review ----
class CvReviewIn(APIModel):
    file_id: uuid.UUID | None = None


@router.post("/career/cv-review", response_model=CvReviewOut, dependencies=[Depends(rate_limit("cv_review", 20, 3600))])
async def cv_review(data: CvReviewIn, user: CurrentUser, db: DB) -> CvReviewOut:
    """Without file_id: the CV built on the site. With file_id: an uploaded CV (PDF or Word, kind "cv")."""
    return await svc.cv_review(db, user, data.file_id)


# ---- #23 interview experiences ----
@router.get("/interviews", response_model=list[InterviewOut])
async def interviews(
    db: DB,
    viewer: OptionalUser,
    q: str | None = Query(default=None, max_length=60),
    company: uuid.UUID | None = None,
    result: Literal["offer", "no_offer", "waiting", "declined"] | None = None,
    offset: int = Query(default=0, ge=0, le=5000),
    limit: int = Query(default=20, ge=1, le=50),
) -> list[InterviewOut]:
    return await svc.interviews_public(db, viewer, q, company, result, offset, limit)


@router.get("/interviews/mine", response_model=list[InterviewOut])
async def my_interviews(user: CurrentUser, db: DB) -> list[InterviewOut]:
    return await svc.interviews_mine(db, user)


@router.post("/interviews", response_model=InterviewOut, status_code=status.HTTP_201_CREATED,
             dependencies=[Depends(rate_limit("interview_post", 10, 3600))])
async def add_interview(data: InterviewIn, user: CurrentUser, db: DB) -> InterviewOut:
    """A moderator checks it before it is public."""
    return await svc.interview_submit(db, user, data)


@router.delete("/interviews/{interview_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_interview(interview_id: uuid.UUID, user: CurrentUser, db: DB) -> Response:
    await svc.interview_delete(db, user, interview_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/admin/interviews", response_model=list[InterviewOut])
async def interview_queue(
    admin: CommunityAdmin, db: DB, status_filter: Literal["pending", "published", "rejected"] = Query(default="pending", alias="status")
) -> list[InterviewOut]:
    return await svc.interviews_queue(db, admin, status_filter)


@router.patch("/admin/interviews/{interview_id}", response_model=InterviewOut)
async def interview_moderate(interview_id: uuid.UUID, data: InterviewModerateIn, admin: Moderate, db: DB) -> InterviewOut:
    return await svc.interview_moderate(db, admin, interview_id, data)


# ---- #24 internship certificates ----
@router.get("/company/certificates", response_model=list[InternshipCertOut])
async def company_certificates(user: CurrentUser, db: DB) -> list[InternshipCertOut]:
    return await svc.cert_list_company(db, user)


@router.post("/company/certificates", response_model=list[InternshipCertOut], status_code=status.HTTP_201_CREATED,
             dependencies=[Depends(rate_limit("cert_issue", 30, 3600))])
async def issue_certificate(data: InternshipCertIn, user: CurrentUser, db: DB) -> list[InternshipCertOut]:
    return await svc.cert_issue(db, user, data)


@router.post("/company/certificates/{cert_id}/revoke", response_model=list[InternshipCertOut])
async def revoke_certificate(cert_id: uuid.UUID, user: CurrentUser, db: DB) -> list[InternshipCertOut]:
    return await svc.cert_revoke(db, user, cert_id)


@router.get("/career/internship-certificates", response_model=list[InternshipCertOut])
async def my_certificates(user: CurrentUser, db: DB) -> list[InternshipCertOut]:
    return await svc.cert_list_mine(db, user)


# ---- #25 university leaderboard ----
@router.get("/universities/leaderboard", response_model=UniversityBoardOut)
async def universities(db: DB) -> UniversityBoardOut:
    return await svc.university_board(db)


# ---- #26 daily streak ----
@router.get("/streak", response_model=StreakOut)
async def my_streak(user: CurrentUser, db: DB) -> StreakOut:
    return await svc.streak(db, user)


# ---- #27 events map ----
@router.get("/events-map", response_model=list[EventPin])
async def events_map(
    db: DB,
    field: FieldKey | None = None,
    city: str | None = Query(default=None, max_length=80),
    days: int = Query(default=120, ge=1, le=365),
) -> list[EventPin]:
    return await svc.event_pins(db, field.value if field else None, city, days)
