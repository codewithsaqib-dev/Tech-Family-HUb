import asyncio
import contextlib
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi import Depends
from fastapi.middleware.cors import CORSMiddleware

from app.core.maintenance import maintenance_guard
from fastapi.responses import JSONResponse

from app.core.clock import today_local
from app.core.config import settings
from app.core.database import SessionLocal, engine
from app.core.errors import AppError
from app.core.tasks import drain
from app.core.headers import SecurityHeadersMiddleware
from app.repositories.opportunity_repo import OpportunityRepository
from app.routers import (
    phase4,
    admin,
    applications,
    auth,
    career,
    community,
    companies,
    contact,
    content,
    events,
    freelance,
    inbox,
    opportunities,
    public,
    tests,
    users,
)

logging.basicConfig(
    level=settings.LOG_LEVEL, format="%(asctime)s %(levelname)s %(name)s: %(message)s"
)
logger = logging.getLogger("app")

# #114 error alerts: on when SENTRY_DSN is set (personal data is not sent).
if settings.SENTRY_DSN:
    try:
        import sentry_sdk

        sentry_sdk.init(dsn=settings.SENTRY_DSN, environment=settings.ENVIRONMENT, traces_sample_rate=0.0, send_default_pii=False)
    except ImportError:
        logger.warning("SENTRY_DSN is set but sentry-sdk is not installed")

API_PREFIX = "/api/v1"


EXPIRE_EVERY_SECONDS = 3600


async def expire_jobs_forever() -> None:
    """#64: once an hour, approved posts past their deadline become 'expired'."""
    while True:
        try:
            async with SessionLocal() as session:
                changed = await OpportunityRepository(session).expire_past_deadline(
                    today_local()
                )
                await session.commit()
            if changed:
                logger.info("Expired %d opportunities past their deadline", changed)
        except Exception:  # keep the loop alive; the next run tries again
            logger.exception("Expiring past-deadline opportunities failed")
        await asyncio.sleep(EXPIRE_EVERY_SECONDS)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # The schema is managed by Alembic (`alembic upgrade head`); nothing is created here.
    task = (
        asyncio.create_task(expire_jobs_forever())
        if settings.ENVIRONMENT != "test"
        else None
    )
    yield
    if task is not None:
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task
    await drain()
    await engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.ENVIRONMENT != "production" else None,
)

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
    max_age=600,
)


@app.exception_handler(AppError)
async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
    body: dict[str, str] = {"detail": exc.detail}
    if exc.code:
        body["code"] = exc.code
    return JSONResponse(body, status_code=exc.status_code)


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception(
        "Unhandled error on %s %s", request.method, request.url.path, exc_info=exc
    )
    return JSONResponse(
        {"detail": "Something went wrong. Please try again."}, status_code=500
    )


for router in (
    auth.router,
    users.router,
    applications.router,
    opportunities.router,
    companies.router,
    contact.router,
    admin.router,
    public.router,
    career.router,
    inbox.router,
    tests.router,
    community.router,
    events.router,
    content.router,
    freelance.router,
    phase4.router,
):
    app.include_router(router, prefix=API_PREFIX, dependencies=[Depends(maintenance_guard)])
