"""#95-#100 freelance: client projects, proposals, gigs, orders, reviews, availability, invoices."""

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status

from app.core.deps import (
    DB,
    CurrentUser,
    OptionalUser,
    Perm,
)

ProjectReview = Perm("opportunities.approve")
GigModerate = Perm("community.moderate")
from app.core.rate_limit import rate_limit
from app.schemas.common import APIModel
from app.schemas.freelance import (
    AvailabilityIn,
    AvailabilityOut,
    DecisionIn,
    FreelanceProfileOut,
    GigIn,
    GigOut,
    InvoiceIn,
    InvoiceOut,
    OrderActionIn,
    OrderIn,
    OrderOut,
    ProjectIn,
    ProjectOut,
    ProposalIn,
    ProposalOut,
    ReviewDecisionIn,
    ReviewIn,
    ReviewOut,
)
from app.services.freelance_service import FreelanceService

router = APIRouter(tags=["freelance"])


class ProjectActionIn(APIModel):
    action: Literal["close", "cancel", "complete", "reopen"]


class HideIn(APIModel):
    hide: bool = True


# ---------------- projects
@router.get("/projects", response_model=list[ProjectOut])
async def projects(
    db: DB,
    viewer: OptionalUser,
    q: str | None = Query(default=None, max_length=80),
    field: str | None = None,
    mine: bool = False,
    status_: str | None = Query(default=None, alias="status"),
) -> list[ProjectOut]:
    return await FreelanceService(db).browse_projects(viewer, q, field, mine, status_)


@router.post(
    "/projects",
    response_model=ProjectOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("project_create", 10, 3600))],
)
async def create_project(data: ProjectIn, user: CurrentUser, db: DB) -> ProjectOut:
    return await FreelanceService(db).create_project(user, data)


@router.get("/projects/{project_id}", response_model=ProjectOut)
async def project(project_id: uuid.UUID, db: DB, viewer: OptionalUser) -> ProjectOut:
    return await FreelanceService(db).get_project(project_id, viewer)


@router.put("/projects/{project_id}", response_model=ProjectOut)
async def update_project(
    project_id: uuid.UUID, data: ProjectIn, user: CurrentUser, db: DB
) -> ProjectOut:
    return await FreelanceService(db).update_project(user, project_id, data)


@router.post("/projects/{project_id}/status", response_model=ProjectOut)
async def project_status(
    project_id: uuid.UUID, data: ProjectActionIn, user: CurrentUser, db: DB
) -> ProjectOut:
    return await FreelanceService(db).set_project_status(user, project_id, data.action)


@router.get("/projects/{project_id}/proposals", response_model=list[ProposalOut])
async def project_proposals(
    project_id: uuid.UUID, user: CurrentUser, db: DB
) -> list[ProposalOut]:
    return await FreelanceService(db).project_proposals(user, project_id)


@router.post(
    "/projects/{project_id}/proposals",
    response_model=ProposalOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("proposal", 30, 3600))],
)
async def propose(
    project_id: uuid.UUID, data: ProposalIn, user: CurrentUser, db: DB
) -> ProposalOut:
    return await FreelanceService(db).propose(user, project_id, data)


@router.get("/proposals/mine", response_model=list[ProposalOut])
async def my_proposals(user: CurrentUser, db: DB) -> list[ProposalOut]:
    return await FreelanceService(db).my_proposals(user)


@router.put("/proposals/{proposal_id}", response_model=ProposalOut)
async def edit_proposal(
    proposal_id: uuid.UUID, data: ProposalIn, user: CurrentUser, db: DB
) -> ProposalOut:
    return await FreelanceService(db).edit_proposal(user, proposal_id, data)


@router.post("/proposals/{proposal_id}/withdraw", response_model=ProposalOut)
async def withdraw(proposal_id: uuid.UUID, user: CurrentUser, db: DB) -> ProposalOut:
    return await FreelanceService(db).withdraw(user, proposal_id)


@router.post("/proposals/{proposal_id}/decision", response_model=ProposalOut)
async def decide(
    proposal_id: uuid.UUID, data: DecisionIn, user: CurrentUser, db: DB
) -> ProposalOut:
    return await FreelanceService(db).decide(user, proposal_id, data.action)


@router.post("/admin/projects/{project_id}/review", response_model=ProjectOut)
async def review_project(
    project_id: uuid.UUID, data: ReviewDecisionIn, admin: ProjectReview, db: DB
) -> ProjectOut:
    return await FreelanceService(db).review_project(
        admin, project_id, data.approve, data.reason
    )


# ---------------- gigs
@router.get("/gigs", response_model=list[GigOut])
async def gigs(
    db: DB,
    viewer: OptionalUser,
    q: str | None = Query(default=None, max_length=80),
    field: str | None = None,
    max_price: int | None = Query(default=None, ge=1),
    freelancer: uuid.UUID | None = None,
) -> list[GigOut]:
    return await FreelanceService(db).browse_gigs(
        viewer, q, field, max_price, freelancer
    )


@router.get("/gigs/mine", response_model=list[GigOut])
async def my_gigs(user: CurrentUser, db: DB) -> list[GigOut]:
    return await FreelanceService(db).my_gigs(user)


@router.post(
    "/gigs",
    response_model=GigOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("gig_create", 10, 3600))],
)
async def create_gig(data: GigIn, user: CurrentUser, db: DB) -> GigOut:
    return await FreelanceService(db).save_gig(user, data)


@router.get("/gigs/{gig_id}", response_model=GigOut)
async def gig(gig_id: uuid.UUID, db: DB, viewer: OptionalUser) -> GigOut:
    return await FreelanceService(db).get_gig(gig_id, viewer)


@router.put("/gigs/{gig_id}", response_model=GigOut)
async def update_gig(
    gig_id: uuid.UUID, data: GigIn, user: CurrentUser, db: DB
) -> GigOut:
    return await FreelanceService(db).save_gig(user, data, gig_id)


@router.post(
    "/gigs/{gig_id}/order",
    response_model=OrderOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("gig_order", 20, 3600))],
)
async def order(
    gig_id: uuid.UUID, data: OrderIn, user: CurrentUser, db: DB
) -> OrderOut:
    return await FreelanceService(db).order(user, gig_id, data.message)


@router.post("/admin/gigs/{gig_id}/hide", response_model=GigOut)
async def hide_gig(
    gig_id: uuid.UUID, data: HideIn, admin: GigModerate, db: DB
) -> GigOut:
    return await FreelanceService(db).hide_gig(admin, gig_id, data.hide)


@router.get("/gig-orders", response_model=list[OrderOut])
async def my_orders(user: CurrentUser, db: DB) -> list[OrderOut]:
    return await FreelanceService(db).my_orders(user)


@router.post("/gig-orders/{order_id}", response_model=OrderOut)
async def order_action(
    order_id: uuid.UUID, data: OrderActionIn, user: CurrentUser, db: DB
) -> OrderOut:
    return await FreelanceService(db).order_action(user, order_id, data.action)


# ---------------- reviews, availability, public summary
@router.post(
    "/freelance/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED
)
async def review(data: ReviewIn, user: CurrentUser, db: DB) -> ReviewOut:
    return await FreelanceService(db).review(user, data)


@router.get("/freelance/reviews/{user_id}", response_model=list[ReviewOut])
async def reviews(user_id: uuid.UUID, db: DB) -> list[ReviewOut]:
    return await FreelanceService(db).reviews_for(user_id)


@router.get("/freelance/profile/{user_id}", response_model=FreelanceProfileOut)
async def freelance_profile(
    user_id: uuid.UUID, db: DB, viewer: OptionalUser
) -> FreelanceProfileOut:
    return await FreelanceService(db).profile(user_id, viewer)


@router.get("/freelance/availability", response_model=AvailabilityOut | None)
async def my_availability(user: CurrentUser, db: DB) -> AvailabilityOut | None:
    return await FreelanceService(db).availability(user.id)


@router.put("/freelance/availability", response_model=AvailabilityOut)
async def set_availability(
    data: AvailabilityIn, user: CurrentUser, db: DB
) -> AvailabilityOut:
    return await FreelanceService(db).set_availability(user, data)


# ---------------- invoices (private to the freelancer)
@router.get("/invoices", response_model=list[InvoiceOut])
async def invoices(user: CurrentUser, db: DB) -> list[InvoiceOut]:
    return await FreelanceService(db).invoices(user)


@router.post(
    "/invoices", response_model=InvoiceOut, status_code=status.HTTP_201_CREATED
)
async def create_invoice(data: InvoiceIn, user: CurrentUser, db: DB) -> InvoiceOut:
    return await FreelanceService(db).save_invoice(user, data)


@router.get("/invoices/{invoice_id}", response_model=InvoiceOut)
async def invoice(invoice_id: uuid.UUID, user: CurrentUser, db: DB) -> InvoiceOut:
    return await FreelanceService(db).invoice(user, invoice_id)


@router.put("/invoices/{invoice_id}", response_model=InvoiceOut)
async def update_invoice(
    invoice_id: uuid.UUID, data: InvoiceIn, user: CurrentUser, db: DB
) -> InvoiceOut:
    return await FreelanceService(db).save_invoice(user, data, invoice_id)


@router.delete("/invoices/{invoice_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_invoice(invoice_id: uuid.UUID, user: CurrentUser, db: DB) -> Response:
    await FreelanceService(db).delete_invoice(user, invoice_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
