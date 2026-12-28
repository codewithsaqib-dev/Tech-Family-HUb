import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response

from app.core.deps import DB, CurrentUser, OptionalUser, Perm, ensure_company

TestsAdmin = Perm("community.tests")
from app.core.rate_limit import rate_limit
from app.schemas.skill_test import AttemptOut, OwnTestOut, ResultOut, ReviewIn, SubmitIn, TestDetail, TestIn, TestSummary
from app.services.test_service import TestService

router = APIRouter(tags=["skill tests"])


@router.get("/tests", response_model=list[TestSummary])
async def list_tests(db: DB, skill: str | None = Query(default=None, max_length=60),
                     level: Literal["beginner", "intermediate", "advanced"] | None = None) -> list[TestSummary]:
    return await TestService(db).browse(skill, level)


@router.get("/tests/for-jobs", response_model=list[TestSummary])
async def for_jobs(user: CurrentUser, db: DB) -> list[TestSummary]:
    """Tests a company can attach to a job: the website's tests and its own approved tests."""
    return await TestService(db).for_jobs(user)


@router.get("/tests/mine", response_model=list[OwnTestOut])
async def my_tests(user: CurrentUser, db: DB) -> list[OwnTestOut]:
    return await TestService(db).mine(user)


@router.get("/tests/results", response_model=list[ResultOut])
async def my_results(user: CurrentUser, db: DB) -> list[ResultOut]:
    return await TestService(db).results(user)


@router.post("/tests", response_model=OwnTestOut, status_code=status.HTTP_201_CREATED,
             dependencies=[Depends(rate_limit("test_create", 10, 3600))])
async def create_test(data: TestIn, user: CurrentUser, db: DB) -> OwnTestOut:
    ensure_company(user, "tests.manage")
    return await TestService(db).create(user, data)


@router.put("/tests/{test_id}", response_model=OwnTestOut)
async def update_test(test_id: uuid.UUID, data: TestIn, user: CurrentUser, db: DB) -> OwnTestOut:
    ensure_company(user, "tests.manage")
    return await TestService(db).update(user, test_id, data)


@router.delete("/tests/{test_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_test(test_id: uuid.UUID, user: CurrentUser, db: DB) -> Response:
    ensure_company(user, "tests.manage")
    await TestService(db).delete(user, test_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/tests/{test_id}", response_model=TestDetail)
async def test_detail(test_id: uuid.UUID, db: DB, viewer: OptionalUser) -> TestDetail:
    return await TestService(db).detail(test_id, viewer)


@router.post("/tests/{test_id}/start", response_model=AttemptOut, dependencies=[Depends(rate_limit("test_start", 20, 3600))])
async def start(test_id: uuid.UUID, user: CurrentUser, db: DB) -> AttemptOut:
    return await TestService(db).start(user, test_id)


@router.post("/tests/attempts/{attempt_id}/submit", response_model=ResultOut)
async def submit(attempt_id: uuid.UUID, data: SubmitIn, user: CurrentUser, db: DB) -> ResultOut:
    return await TestService(db).submit(user, attempt_id, data)


@router.get("/admin/tests", response_model=list[OwnTestOut])
async def admin_tests(admin: TestsAdmin, db: DB,
                      status_filter: Literal["pending", "approved", "rejected"] = Query(default="pending", alias="status")) -> list[OwnTestOut]:
    return await TestService(db).admin_list(status_filter)


@router.patch("/admin/tests/{test_id}", response_model=OwnTestOut)
async def review(test_id: uuid.UUID, data: ReviewIn, admin: TestsAdmin, db: DB) -> OwnTestOut:
    return await TestService(db).review(admin, test_id, data)
