import os
import subprocess
import sys
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from dotenv import dotenv_values

# ---- Test database: PostgreSQL, throwaway. Configure before the app is imported. ----
BACKEND_DIR = Path(__file__).resolve().parent.parent
_env = {**dotenv_values(BACKEND_DIR / ".env"), **os.environ}
TEST_DATABASE_URL = _env.get("TEST_DATABASE_URL")
TEST_MIGRATION_DATABASE_URL = _env.get("TEST_MIGRATION_DATABASE_URL") or TEST_DATABASE_URL
if not TEST_DATABASE_URL or not TEST_MIGRATION_DATABASE_URL:
    raise RuntimeError("Set TEST_DATABASE_URL and TEST_MIGRATION_DATABASE_URL (see backend/.env.example).")
for _url in (TEST_DATABASE_URL, TEST_MIGRATION_DATABASE_URL):
    # Every run drops the schema: refuse anything that is not clearly a test database.
    if not urlparse(_url).path.rstrip("/").endswith("_test"):
        raise RuntimeError(f"Refusing to run tests against a database whose name does not end in _test: {_url}")

os.environ.update(
    {
        "ENVIRONMENT": "test",
        "DATABASE_URL": TEST_DATABASE_URL,  # the API runs as the least-privilege app role
        "MIGRATION_DATABASE_URL": TEST_MIGRATION_DATABASE_URL,  # schema owner, for migrations and clean-up
        "SECRET_KEY": "test-secret-key-that-is-long-enough-1234567890",
        "COOKIE_SECURE": "false",
        "CORS_ORIGINS": "http://localhost:3000",
        "DB_POOL_SIZE": "5",
        "DB_MAX_OVERFLOW": "5",
        "ADMIN_EMAIL": "",
        "ADMIN_PASSWORD": "",
        "UPLOAD_DIR": "/tmp/thf-test-uploads",
        "COMPANY_VERIFICATION_STRICT": "false",
        "REQUIRE_2FA_STAFF": "false",
    }
)

import httpx  # noqa: E402
import pytest  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.core.database import SessionLocal, engine, make_engine  # noqa: E402
from app.core.rate_limit import limiter  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base, User  # noqa: E402
from app.models.enums import AccountStatus, Role  # noqa: E402
from app.services.stats_service import clear_stats_cache  # noqa: E402

_TABLES = ", ".join(t.name for t in Base.metadata.sorted_tables)


def _alembic(*args: str) -> None:
    subprocess.run(
        [sys.executable, "-m", "alembic", *args],
        cwd=BACKEND_DIR,
        env={**os.environ},
        check=True,
        capture_output=True,
    )


@pytest.fixture(scope="session")
def migrated_schema() -> None:
    """Fresh schema from the real migration: downgrade to empty, then upgrade (tests both directions)."""
    _alembic("downgrade", "base")
    _alembic("upgrade", "head")


@pytest.fixture(scope="session")
async def owner_engine(migrated_schema: None) -> AsyncIterator[Any]:
    eng = make_engine(TEST_MIGRATION_DATABASE_URL, application_name="techfamilyhub-tests")
    yield eng
    await eng.dispose()
    await engine.dispose()


@pytest.fixture(autouse=True)
async def fresh_db(owner_engine: Any) -> AsyncIterator[None]:
    async with owner_engine.begin() as conn:
        await conn.execute(text(f"TRUNCATE {_TABLES} RESTART IDENTITY CASCADE"))
    limiter.reset()
    clear_stats_cache()
    yield


API = "/api/v1"
ADMIN_EMAIL = "admin@test.pk"
ADMIN_PASSWORD = "AdminPass123"


@pytest.fixture
async def client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as c:
        yield c


@pytest.fixture
async def make_client() -> AsyncIterator[Any]:
    """Factory for extra clients (separate cookie jars = separate browsers)."""
    clients: list[httpx.AsyncClient] = []

    def _make() -> httpx.AsyncClient:
        c = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
        clients.append(c)
        return c

    yield _make
    for c in clients:
        await c.aclose()


def register_payload(email: str = "ali@test.pk", role: str = "student", **overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "full_name": "Ali Khan",
        "email": email,
        "password": "Password123",
        "role": role,
        "website": "",
        "profile": {
            "whatsapp": "0300 1234567",
            "phone": "0946 712345",
            "city": "Mingora",
            "institution": "University of Swat",
            "fields": ["software_engineering", "ai"],
            "level": "beginner",
            "linkedin_url": None,
            "github_url": "https://github.com/ali",
            "portfolio_url": None,
            "other_url": None,
            "looking_for": ["internship"],
        },
    }
    payload.update(overrides)
    return payload


def opportunity_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "company_name": "Swat Soft",
        "contact_person": "HR Team",
        "contact_email": "hr@swatsoft.pk",
        "contact_phone": "",
        "title": "Junior React Developer",
        "type": "job",
        "field": "web_mobile",
        "location": "Remote",
        "is_remote": True,
        "apply_link": "https://swatsoft.pk/jobs/1",
        "deadline": None,
        "description": "Build React screens with our team and learn code review.",
        "website": "",
    }
    payload.update(overrides)
    return payload


async def create_admin() -> None:
    async with SessionLocal() as s:
        s.add(
            User(
                email=ADMIN_EMAIL,
                password_hash=hash_password(ADMIN_PASSWORD),
                full_name="Admin",
                role=Role.ADMIN,
                status=AccountStatus.ACTIVE,
                is_super_admin=True,
            )
        )
        await s.commit()


async def login(client: httpx.AsyncClient, email: str, password: str) -> httpx.Response:
    return await client.post(f"{API}/auth/login", json={"email": email, "password": password})


async def admin_client(make_client: Any) -> httpx.AsyncClient:
    await create_admin()
    c = make_client()
    r = await login(c, ADMIN_EMAIL, ADMIN_PASSWORD)
    assert r.status_code == 200, r.text
    return c


async def active_company(make_client: Any, admin: httpx.AsyncClient, email: str = "hr@company.pk") -> httpx.AsyncClient:
    """Registers a company and has the admin approve it."""
    c = make_client()
    r = await c.post(f"{API}/auth/register", json=register_payload(email=email, role="company"))
    assert r.status_code == 201, r.text
    user_id = r.json()["user"]["id"]
    r = await admin.patch(f"{API}/admin/users/{user_id}/verify", json={"approve": True})
    assert r.status_code == 200, r.text
    return c
