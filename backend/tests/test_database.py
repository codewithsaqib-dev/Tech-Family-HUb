"""Guarantees that now live in PostgreSQL itself (not only in the API)."""

import uuid
from typing import Any

import httpx
import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, IntegrityError

from app.core.database import SessionLocal
from tests.conftest import API, active_company, admin_client, opportunity_payload, register_payload


async def _user_id(client: httpx.AsyncClient, **kw: Any) -> str:
    r = await client.post(f"{API}/auth/register", json=register_payload(**kw))
    assert r.status_code == 201, r.text
    return r.json()["user"]["id"]


async def test_app_role_cannot_change_schema() -> None:
    async with SessionLocal() as s:
        with pytest.raises(DBAPIError, match="permission denied"):
            await s.execute(text("CREATE TABLE should_fail (id int)"))
        await s.rollback()
        with pytest.raises(DBAPIError, match="must be owner"):
            await s.execute(text("ALTER TABLE users ADD COLUMN should_fail int"))


async def test_email_unique_case_insensitive_in_db(client: httpx.AsyncClient) -> None:
    await _user_id(client, email="ali@test.pk")
    async with SessionLocal() as s:
        with pytest.raises(IntegrityError):
            await s.execute(
                text(
                    "INSERT INTO users (id, email, password_hash, full_name, role, status) "
                    "VALUES (:id, 'ALI@TEST.PK', 'x', 'Copy', 'student', 'active')"
                ),
                {"id": uuid.uuid4()},
            )


async def test_profile_checks_enforced_in_db(client: httpx.AsyncClient) -> None:
    uid = await _user_id(client)
    async with SessionLocal() as s:
        with pytest.raises(IntegrityError, match="ck_profiles_at_least_one_link"):
            await s.execute(
                text("UPDATE profiles SET linkedin_url = NULL, github_url = NULL WHERE user_id = :u"), {"u": uid}
            )
        await s.rollback()
        with pytest.raises(IntegrityError, match="ck_profiles_fields_valid"):
            await s.execute(text("UPDATE profiles SET fields = ARRAY['astrology'] WHERE user_id = :u"), {"u": uid})
        await s.rollback()
        country = (await s.execute(text("SELECT country FROM profiles WHERE user_id = :u"), {"u": uid})).scalar_one()
        assert country == "Pakistan"


async def test_full_text_search_prefix_and_safety(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    for title in ("Senior Django Engineer", "Graphic Design Internship"):
        r = await company.post(f"{API}/opportunities", json=opportunity_payload(title=title))
        await admin.patch(f"{API}/admin/opportunities/{r.json()['id']}", json={"action": "approve"})

    async def titles(q: str) -> set[str]:
        r = await client.get(f"{API}/opportunities", params={"q": q})
        assert r.status_code == 200, r.text
        return {o["title"] for o in r.json()["items"]}

    assert await titles("djan") == {"Senior Django Engineer"}  # prefix match
    assert await titles("INTERN design") == {"Graphic Design Internship"}  # all words, any case
    assert await titles("swat soft") == {"Senior Django Engineer", "Graphic Design Internship"}  # company name
    assert await titles("x' | y:* & !z") == set()  # tsquery syntax is stripped, never executed
    assert await titles("!!!") == set()
