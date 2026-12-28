"""#95-#100 freelance marketplace schemas."""

import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, model_validator

from app.schemas.common import APIModel
from app.schemas.inbox import PersonRef

Short = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)
]
Money = Annotated[int, Field(ge=0, le=100_000_000)]


class ProjectIn(APIModel):
    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=5, max_length=150)
    ]
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=30, max_length=8000)
    ]
    field: Annotated[str | None, StringConstraints(max_length=40)] = None
    skills: Annotated[list[Short], Field(max_length=12)] = []
    budget_min: Money
    budget_max: Money
    deadline: date | None = None
    remote: bool = True
    city: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=80)
    ] = None

    @model_validator(mode="after")
    def _budget(self) -> "ProjectIn":
        if self.budget_max < self.budget_min:
            raise ValueError("The highest budget must be at least the lowest budget")
        if self.budget_max == 0:
            raise ValueError("Please give a budget")
        return self


class ProjectOut(APIModel):
    id: uuid.UUID
    title: str
    description: str
    field: str | None
    skills: list[str]
    budget_min: int
    budget_max: int
    deadline: date | None
    remote: bool
    city: str | None
    status: str
    reject_reason: str | None = None
    created_at: datetime
    client: PersonRef
    proposals: int = 0
    is_owner: bool = False
    my_proposal: "ProposalOut | None" = None
    hired: PersonRef | None = None
    reviewed_by_me: bool = False


class ProposalIn(APIModel):
    price: Annotated[int, Field(ge=1, le=100_000_000)]
    days: Annotated[int, Field(ge=1, le=365)]
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=20, max_length=4000)
    ]


class ProposalOut(APIModel):
    id: uuid.UUID
    project_id: uuid.UUID
    project_title: str | None = None
    project_status: str | None = None
    freelancer: PersonRef
    price: int
    days: int
    message: str
    status: str
    created_at: datetime
    rating: float | None = None
    reviews: int = 0


class DecisionIn(APIModel):
    action: Literal["shortlist", "accept", "decline"]


class ReviewDecisionIn(APIModel):
    approve: bool
    reason: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=300)
    ] = None


class GigIn(APIModel):
    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=8, max_length=120)
    ]
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=30, max_length=6000)
    ]
    field: Annotated[str | None, StringConstraints(max_length=40)] = None
    tags: Annotated[list[Short], Field(max_length=10)] = []
    price: Annotated[int, Field(ge=1, le=100_000_000)]
    delivery_days: Annotated[int, Field(ge=1, le=180)]
    includes: Annotated[
        list[
            Annotated[
                str,
                StringConstraints(strip_whitespace=True, min_length=1, max_length=120),
            ]
        ],
        Field(max_length=12),
    ] = []
    image_ids: Annotated[list[uuid.UUID], Field(max_length=6)] = []
    status: Literal["active", "paused"] = "active"


class GigOut(APIModel):
    id: uuid.UUID
    title: str
    description: str
    field: str | None
    tags: list[str]
    price: int
    delivery_days: int
    includes: list[str]
    image_ids: list[uuid.UUID]
    status: str
    created_at: datetime
    freelancer: PersonRef
    rating: float | None = None
    reviews: int = 0
    orders_done: int = 0
    availability: str | None = None
    is_owner: bool = False


class OrderIn(APIModel):
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=10, max_length=3000)
    ]


class OrderActionIn(APIModel):
    action: Literal["accept", "decline", "complete", "cancel"]


class OrderOut(APIModel):
    id: uuid.UUID
    gig_id: uuid.UUID
    gig_title: str
    client: PersonRef
    freelancer: PersonRef
    message: str
    price: int
    status: str
    created_at: datetime
    completed_at: datetime | None
    i_am: Literal["client", "freelancer"]
    reviewed_by_me: bool = False


class ReviewIn(APIModel):
    project_id: uuid.UUID | None = None
    order_id: uuid.UUID | None = None
    rating: Annotated[int, Field(ge=1, le=5)]
    text: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=1000)
    ] = None

    @model_validator(mode="after")
    def _one(self) -> "ReviewIn":
        if (self.project_id is None) == (self.order_id is None):
            raise ValueError("Choose the project or the order you are reviewing")
        return self


class ReviewOut(APIModel):
    id: uuid.UUID
    author: PersonRef
    rating: int
    text: str | None
    created_at: datetime
    about: str


class BusyRange(APIModel):
    start: date
    end: date
    note: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=80)
    ] = None

    @model_validator(mode="after")
    def _order(self) -> "BusyRange":
        if self.end < self.start:
            raise ValueError("The end date must be after the start date")
        return self


class AvailabilityIn(APIModel):
    status: Literal["available", "limited", "busy"]
    hours_per_week: Annotated[int | None, Field(ge=1, le=80)] = None
    note: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=200)
    ] = None
    busy: Annotated[list[BusyRange], Field(max_length=20)] = []


class AvailabilityOut(APIModel):
    status: str
    hours_per_week: int | None
    note: str | None
    busy: list[dict[str, str | None]]
    updated_at: datetime | None = None


class FreelanceProfileOut(APIModel):
    rating: float | None
    reviews: int
    projects_done: int
    availability: AvailabilityOut | None
    gigs: list[GigOut]
    recent_reviews: list[ReviewOut]


class InvoiceItem(APIModel):
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
    ]
    qty: Annotated[float, Field(gt=0, le=100000)]
    rate: Annotated[float, Field(ge=0, le=100_000_000)]


class InvoiceIn(APIModel):
    number: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=30)
    ] = None
    client_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=150)
    ]
    client_contact: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=200)
    ] = None
    currency: Literal["PKR", "USD", "EUR", "GBP", "AED", "SAR"] = "PKR"
    items: Annotated[list[InvoiceItem], Field(min_length=1, max_length=30)]
    discount: Annotated[int, Field(ge=0, le=100_000_000)] = 0
    tax_percent: Annotated[int, Field(ge=0, le=50)] = 0
    issue_date: date
    due_date: date | None = None
    notes: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=1000)
    ] = None
    payment_details: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=500)
    ] = None
    status: Literal["draft", "sent", "paid"] = "draft"
    project_id: uuid.UUID | None = None


class InvoiceOut(APIModel):
    id: uuid.UUID
    number: str
    client_name: str
    client_contact: str | None
    currency: str
    items: list[dict[str, object]]
    discount: int
    tax_percent: int
    issue_date: date
    due_date: date | None
    notes: str | None
    payment_details: str | None
    status: str
    project_id: uuid.UUID | None
    subtotal: float
    tax: float
    total: float
    freelancer_name: str
    freelancer_email: str
    created_at: datetime


ProjectOut.model_rebuild()
