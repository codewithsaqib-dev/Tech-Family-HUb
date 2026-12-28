from typing import Any

import httpx

from tests.conftest import API, admin_client, login, register_payload


async def test_register_sets_cookies_and_returns_user(client: httpx.AsyncClient) -> None:
    r = await client.post(f"{API}/auth/register", json=register_payload(email="ALI@Test.pk "))
    assert r.status_code == 201, r.text
    user = r.json()["user"]
    assert user["email"] == "ali@test.pk"
    assert user["role"] == "student" and user["status"] == "active"
    assert user["profile"]["fields"] == ["software_engineering", "ai"]
    assert "password" not in r.text and "password_hash" not in r.text

    cookies = r.headers.get_list("set-cookie")
    access = next(c for c in cookies if c.startswith("access_token="))
    refresh = next(c for c in cookies if c.startswith("refresh_token="))
    session = next(c for c in cookies if c.startswith("thf_session="))
    assert "HttpOnly" in access and "HttpOnly" in refresh and "HttpOnly" not in session
    assert "Path=/api/v1/auth" in refresh
    assert "samesite=lax" in access.lower()
    assert session.startswith("thf_session=student")

    me = await client.get(f"{API}/auth/me")
    assert me.status_code == 200 and me.json()["email"] == "ali@test.pk"


async def test_company_starts_pending(client: httpx.AsyncClient) -> None:
    r = await client.post(f"{API}/auth/register", json=register_payload(email="hr@co.pk", role="company"))
    assert r.status_code == 201
    assert r.json()["user"]["status"] == "pending_verification"


async def test_register_rejects_bad_input(client: httpx.AsyncClient) -> None:
    # admin role cannot be chosen
    r = await client.post(f"{API}/auth/register", json=register_payload(role="admin"))
    assert r.status_code == 422
    # weak password
    r = await client.post(f"{API}/auth/register", json=register_payload(password="password"))
    assert r.status_code == 422
    # no links at all
    p = register_payload()
    p["profile"]["github_url"] = None
    r = await client.post(f"{API}/auth/register", json=p)
    assert r.status_code == 422 and "at least one link" in r.text
    # honeypot filled
    r = await client.post(f"{API}/auth/register", json=register_payload(website="http://spam.example"))
    assert r.status_code == 422


async def test_duplicate_email_conflict(client: httpx.AsyncClient) -> None:
    assert (await client.post(f"{API}/auth/register", json=register_payload())).status_code == 201
    r = await client.post(f"{API}/auth/register", json=register_payload(email="Ali@test.pk"))
    assert r.status_code == 409


async def test_login_wrong_and_right_password(client: httpx.AsyncClient, make_client: Any) -> None:
    await client.post(f"{API}/auth/register", json=register_payload())
    other = make_client()
    r = await login(other, "ali@test.pk", "WrongPass1")
    assert r.status_code == 401
    r = await login(other, "nobody@test.pk", "Password123")
    assert r.status_code == 401
    r = await login(other, "ali@test.pk", "Password123")
    assert r.status_code == 200 and r.json()["user"]["role"] == "student"


async def test_refresh_rotates_and_detects_reuse(client: httpx.AsyncClient) -> None:
    await client.post(f"{API}/auth/register", json=register_payload())
    old_refresh = client.cookies.get("refresh_token")
    assert old_refresh

    r = await client.post(f"{API}/auth/refresh")
    assert r.status_code == 200
    new_refresh = client.cookies.get("refresh_token")
    assert new_refresh and new_refresh != old_refresh

    # Replaying the old (rotated) token fails and revokes the whole session family.
    async with httpx.AsyncClient(transport=client._transport, base_url="http://test") as thief:
        thief.cookies.set("refresh_token", old_refresh, path="/api/v1/auth")
        assert (await thief.post(f"{API}/auth/refresh")).status_code == 401
    assert (await client.post(f"{API}/auth/refresh")).status_code == 401


async def test_logout_revokes_refresh_token(client: httpx.AsyncClient) -> None:
    await client.post(f"{API}/auth/register", json=register_payload())
    token = client.cookies.get("refresh_token")
    r = await client.post(f"{API}/auth/logout")
    assert r.status_code == 204
    assert any(c.startswith("access_token=") and "Max-Age=0" in c for c in r.headers.get_list("set-cookie"))
    async with httpx.AsyncClient(transport=client._transport, base_url="http://test") as replay:
        replay.cookies.set("refresh_token", token, path="/api/v1/auth")
        assert (await replay.post(f"{API}/auth/refresh")).status_code == 401


async def test_me_requires_login(client: httpx.AsyncClient) -> None:
    assert (await client.get(f"{API}/auth/me")).status_code == 401
    client.cookies.set("access_token", "not-a-jwt")
    assert (await client.get(f"{API}/auth/me")).status_code == 401


async def test_roles_are_enforced(client: httpx.AsyncClient, make_client: Any) -> None:
    await client.post(f"{API}/auth/register", json=register_payload())
    assert (await client.get(f"{API}/admin/stats")).status_code == 403
    assert (await client.get(f"{API}/admin/users")).status_code == 403
    assert (await client.post(f"{API}/opportunities", json={})).status_code in (403, 422)

    admin = await admin_client(make_client)
    r = await admin.get(f"{API}/admin/users")
    assert r.status_code == 200
    assert {u["email"] for u in r.json()["items"]} >= {"ali@test.pk"}


async def test_rejected_account_is_locked_out(client: httpx.AsyncClient, make_client: Any) -> None:
    r = await client.post(f"{API}/auth/register", json=register_payload(email="hr@co.pk", role="company"))
    user_id = r.json()["user"]["id"]
    admin = await admin_client(make_client)
    assert (await admin.patch(f"{API}/admin/users/{user_id}/verify", json={"approve": False})).status_code == 200
    # existing access token stops working at once, refresh is revoked, login refused
    assert (await client.get(f"{API}/auth/me")).status_code == 401
    assert (await client.post(f"{API}/auth/refresh")).status_code == 401
    assert (await login(make_client(), "hr@co.pk", "Password123")).status_code == 403


async def test_login_rate_limited(client: httpx.AsyncClient) -> None:
    codes = [(await login(client, "x@test.pk", "Wrong12345")).status_code for _ in range(11)]
    assert codes[:10] == [401] * 10
    assert codes[10] == 429


async def test_foreign_origin_blocked(client: httpx.AsyncClient) -> None:
    r = await client.post(
        f"{API}/auth/login", json={"email": "a@b.pk", "password": "x"}, headers={"Origin": "https://evil.example"}
    )
    assert r.status_code == 403
    r = await client.post(
        f"{API}/auth/login", json={"email": "a@b.pk", "password": "x"}, headers={"Origin": "http://localhost:3000"}
    )
    assert r.status_code == 401


async def test_forgot_password_same_answer(client: httpx.AsyncClient) -> None:
    await client.post(f"{API}/auth/register", json=register_payload())
    a = await client.post(f"{API}/auth/forgot-password", json={"email": "ali@test.pk"})
    b = await client.post(f"{API}/auth/forgot-password", json={"email": "ghost@test.pk"})
    assert a.status_code == b.status_code == 200
    assert a.json() == b.json()


async def test_update_profile(client: httpx.AsyncClient) -> None:
    await client.post(f"{API}/auth/register", json=register_payload())
    r = await client.patch(f"{API}/users/me", json={"full_name": "Ali Raza", "profile": {"city": "Peshawar"}})
    assert r.status_code == 200
    assert r.json()["full_name"] == "Ali Raza" and r.json()["profile"]["city"] == "Peshawar"
    # removing the only link is refused
    r = await client.patch(f"{API}/users/me", json={"profile": {"github_url": None}})
    assert r.status_code == 400


async def test_security_headers(client: httpx.AsyncClient) -> None:
    r = await client.get(f"{API}/stats")
    assert r.status_code == 200
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert "default-src 'none'" in r.headers["content-security-policy"]
