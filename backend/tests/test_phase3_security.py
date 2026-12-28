"""Phase 3 security: two-factor login (#48), active sessions (#49), Google/LinkedIn sign-in (#41)."""

import time
from typing import Any
from urllib.parse import parse_qs, urlparse

import pyotp

from app.core.config import settings
from app.services import oauth_service
from tests.conftest import API, admin_client, register_payload
from tests.test_phase3_career import member


def code_for(secret: str, offset: int = 0) -> str:
    return pyotp.TOTP(secret).at(int(time.time()) + offset * 30)


async def test_two_factor_login(make_client: Any) -> None:
    ali = await member(make_client)
    setup = (await ali.post(f"{API}/auth/2fa/setup")).json()
    assert setup["uri"].startswith("otpauth://totp/")
    assert (
        await ali.post(f"{API}/auth/2fa/enable", json={"code": "000000"})
    ).status_code == 400
    codes = (
        await ali.post(
            f"{API}/auth/2fa/enable", json={"code": code_for(setup["secret"])}
        )
    ).json()["recovery_codes"]
    assert len(codes) == 8
    assert (await ali.get(f"{API}/auth/me")).json()["two_factor_enabled"] is True

    b = make_client()
    r = (
        await b.post(
            f"{API}/auth/login",
            json={"email": "ali@test.pk", "password": "Password123"},
        )
    ).json()
    assert r["user"] is None and r["ticket"]
    assert (await b.get(f"{API}/auth/me")).status_code == 401  # no session yet
    # the code that turned 2FA on cannot be used again; a later code works
    assert (
        await b.post(
            f"{API}/auth/login/2fa",
            json={"ticket": r["ticket"], "code": code_for(setup["secret"])},
        )
    ).status_code == 400
    ok = await b.post(
        f"{API}/auth/login/2fa",
        json={"ticket": r["ticket"], "code": code_for(setup["secret"], 1)},
    )
    assert ok.status_code == 200, ok.text
    assert (await b.get(f"{API}/auth/me")).status_code == 200

    # a recovery code works once
    c = make_client()
    t = (
        await c.post(
            f"{API}/auth/login",
            json={"email": "ali@test.pk", "password": "Password123"},
        )
    ).json()["ticket"]
    assert (
        await c.post(f"{API}/auth/login/2fa", json={"ticket": t, "code": codes[0]})
    ).status_code == 200
    d = make_client()
    t = (
        await d.post(
            f"{API}/auth/login",
            json={"email": "ali@test.pk", "password": "Password123"},
        )
    ).json()["ticket"]
    assert (
        await d.post(f"{API}/auth/login/2fa", json={"ticket": t, "code": codes[0]})
    ).status_code == 400

    assert (
        await ali.post(
            f"{API}/auth/2fa/disable", json={"password": "wrong", "code": codes[1]}
        )
    ).status_code == 400
    assert (
        await ali.post(
            f"{API}/auth/2fa/disable",
            json={"password": "Password123", "code": codes[1]},
        )
    ).status_code == 200
    r = (
        await make_client().post(
            f"{API}/auth/login",
            json={"email": "ali@test.pk", "password": "Password123"},
        )
    ).json()
    assert r["user"]["email"] == "ali@test.pk"


async def test_staff_must_turn_on_two_factor(
    make_client: Any, monkeypatch: Any
) -> None:
    admin = await admin_client(make_client)
    monkeypatch.setattr(settings, "REQUIRE_2FA_STAFF", True)
    r = await admin.get(f"{API}/admin/stats")
    assert r.status_code == 403 and r.json()["code"] == "two_factor_setup_required"
    me = (await admin.get(f"{API}/auth/me")).json()
    assert me["two_factor_required"] is True
    secret = (await admin.post(f"{API}/auth/2fa/setup")).json()["secret"]
    await admin.post(f"{API}/auth/2fa/enable", json={"code": code_for(secret)})
    assert (await admin.get(f"{API}/admin/stats")).status_code == 200
    assert (
        await admin.post(
            f"{API}/auth/2fa/disable",
            json={"password": "x", "code": code_for(secret, 1)},
        )
    ).status_code == 403


async def test_active_sessions(make_client: Any) -> None:
    phone = await member(make_client)
    laptop = make_client()
    await laptop.post(
        f"{API}/auth/login",
        json={"email": "ali@test.pk", "password": "Password123"},
        headers={"user-agent": "Laptop Chrome"},
    )
    await laptop.post(
        f"{API}/auth/refresh", headers={"user-agent": "Laptop Chrome"}
    )  # rotation keeps the same session
    rows = (await laptop.get(f"{API}/auth/sessions")).json()
    assert len(rows) == 2 and sum(r["current"] for r in rows) == 1
    assert next(r for r in rows if r["current"])["user_agent"] == "Laptop Chrome"
    assert (await laptop.post(f"{API}/auth/sessions/end-others")).status_code == 200
    assert len((await laptop.get(f"{API}/auth/sessions")).json()) == 1
    assert (
        await phone.post(f"{API}/auth/refresh")
    ).status_code == 401  # the phone was logged out
    sid = (await laptop.get(f"{API}/auth/sessions")).json()[0]["id"]
    assert (await laptop.delete(f"{API}/auth/sessions/{sid}")).status_code == 204
    assert (await laptop.post(f"{API}/auth/refresh")).status_code == 401


async def test_oauth_sign_in(make_client: Any, monkeypatch: Any) -> None:
    assert (await make_client().get(f"{API}/auth/oauth/providers")).json() == {
        "providers": []
    }
    assert (
        await make_client().get(f"{API}/auth/oauth/google/start")
    ).status_code == 404
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "id")
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "secret")
    who = {"sub": "g-1", "email": "new@gmail.com", "name": "Sana Ali"}

    async def fake_identity(provider: str, code: str) -> dict[str, Any]:
        assert provider == "google" and code == "abc"
        return dict(who)

    monkeypatch.setattr(oauth_service, "fetch_identity", fake_identity)

    async def go(c: Any) -> Any:
        r = await c.get(f"{API}/auth/oauth/google/start", params={"next": "/freelance"})
        assert r.status_code == 302
        state = parse_qs(urlparse(r.headers["location"]).query)["state"][0]
        assert (
            (
                await c.get(
                    f"{API}/auth/oauth/google/callback",
                    params={"code": "abc", "state": "wrong"},
                )
            )
            .headers["location"]
            .startswith(settings.FRONTEND_URL.rstrip("/") + "/login?error=")
        )
        r = await c.get(f"{API}/auth/oauth/google/start", params={"next": "/freelance"})
        state = parse_qs(urlparse(r.headers["location"]).query)["state"][0]
        return await c.get(
            f"{API}/auth/oauth/google/callback", params={"code": "abc", "state": state}
        )

    c = make_client()
    r = await go(c)
    token = parse_qs(urlparse(r.headers["location"]).query)["oauth"][0]
    info = (await c.get(f"{API}/auth/oauth/signup", params={"token": token})).json()
    assert info["email"] == "new@gmail.com"
    body = register_payload(email="ignored@x.pk", role="freelancer")
    body.pop("email"), body.pop("password")
    r = await c.post(
        f"{API}/auth/oauth/complete",
        json={**body, "token": token, "full_name": "Sana Ali"},
    )
    assert r.status_code == 201, r.text
    assert (
        r.json()["user"]["email"] == "new@gmail.com"
        and r.json()["user"]["oauth_only"] is True
    )
    # no password yet: can set one without the current one
    assert (
        await c.post(f"{API}/users/me/password", json={"new_password": "NewPass123"})
    ).status_code == 200
    assert (
        await c.post(
            f"{API}/auth/oauth/complete",
            json={**body, "token": token, "full_name": "Sana Ali"},
        )
    ).status_code == 409

    # next time: straight in, to the page they came from
    r = await go(make_client())
    assert r.headers["location"].endswith("/freelance")
    # an existing password account with the same email is linked, not duplicated
    await member(make_client, "ali@test.pk")
    who.update(sub="g-2", email="ali@test.pk")
    r = await go(make_client())
    assert r.headers["location"].endswith(
        "/freelance"
    ) and "access_token" in r.headers.get("set-cookie", "")


async def test_admin_queue_and_monthly_report(make_client: Any) -> None:
    admin = await admin_client(make_client)
    await member(make_client)
    client = await member(make_client, "boss@biz.pk", role="client")
    await client.post(
        f"{API}/projects",
        json={
            "title": "Shop website build",
            "description": "A simple website for my shop with a contact form please.",
            "budget_min": 5000,
            "budget_max": 9000,
        },
    )
    q = {i["key"]: i for i in (await admin.get(f"{API}/admin/queue")).json()}
    assert (
        q["client_projects"]["count"] == 1
        and q["client_projects"]["href"] == "/admin/freelance"
    )
    r = (await admin.get(f"{API}/admin/monthly-report")).json()
    assert (
        r["new_members"] == 2 and r["new_by_role"]["client"] == 1 and r["daily_signups"]
    )
    assert (
        await admin.get(f"{API}/admin/monthly-report", params={"month": "2026-13"})
    ).status_code == 422
    assert (await client.get(f"{API}/admin/queue")).status_code == 403
