"""Fix-list phase 1: reports, scam flag, expiry, job editing, passwords, admin tools, announcements."""

from datetime import timedelta
from typing import Any

import httpx
from sqlalchemy import update

from app.core.clock import today_local
from app.core.database import SessionLocal
from app.core.scam import scam_flag
from app.core.security import create_token
from app.models import Opportunity
from tests.conftest import API, active_company, admin_client, login, opportunity_payload, register_payload


async def _post_and_approve(company: httpx.AsyncClient, admin: httpx.AsyncClient, **kw: Any) -> str:
    r = await company.post(f"{API}/opportunities", json=opportunity_payload(**kw))
    assert r.status_code == 201, r.text
    oid = r.json()["id"]
    r = await admin.patch(f"{API}/admin/opportunities/{oid}", json={"action": "approve"})
    assert r.status_code == 200, r.text
    return oid


async def _member(make_client: Any, email: str) -> httpx.AsyncClient:
    c = make_client()
    r = await c.post(f"{API}/auth/register", json=register_payload(email=email))
    assert r.status_code == 201, r.text
    return c


# ---- #63 scam words ----

def test_scam_flag_words() -> None:
    assert scam_flag("Pay a registration fee of Rs 2000 first") == "Possible scam words: registration fee"
    assert scam_flag("Junior React developer, Swat office") is None
    assert "paise jama" in (scam_flag("Pehle 500 paise jama karwayein") or "")


async def test_scam_words_flag_the_post_for_admins(make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    r = await company.post(
        f"{API}/opportunities",
        json=opportunity_payload(description="Great job. A refundable security deposit is needed before joining."),
    )
    assert r.status_code == 201
    assert "flag_reason" not in r.json()  # never shown to the poster
    queue = (await admin.get(f"{API}/admin/opportunities")).json()["items"]
    assert queue[0]["flag_reason"] == "Possible scam words: security deposit"
    # approving clears the warning
    r = await admin.patch(f"{API}/admin/opportunities/{queue[0]['id']}", json={"action": "approve"})
    assert r.json()["flag_reason"] is None


# ---- #19 reports ----

async def test_report_flow_and_auto_hide(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    oid = await _post_and_approve(company, admin)

    # must be logged in
    assert (await client.post(f"{API}/opportunities/{oid}/report", json={"reason": "fake_job"})).status_code == 401
    # "other" needs details
    m1 = await _member(make_client, "m1@test.pk")
    assert (await m1.post(f"{API}/opportunities/{oid}/report", json={"reason": "other"})).status_code == 422
    r = await m1.post(f"{API}/opportunities/{oid}/report", json={"reason": "asked_money", "details": "Asked Rs 3000"})
    assert r.status_code == 201 and r.json()["status"] == "open"
    # one report per member
    assert (await m1.post(f"{API}/opportunities/{oid}/report", json={"reason": "fake_job"})).status_code == 409
    # the poster cannot report their own post
    assert (await company.post(f"{API}/opportunities/{oid}/report", json={"reason": "fake_job"})).status_code == 400

    stats = (await admin.get(f"{API}/admin/stats")).json()
    assert stats["open_reports"] == 1

    # third report hides the job and sends it back to the admin queue
    for email in ("m2@test.pk", "m3@test.pk"):
        m = await _member(make_client, email)
        assert (await m.post(f"{API}/opportunities/{oid}/report", json={"reason": "fake_job"})).status_code == 201
    assert (await client.get(f"{API}/opportunities/{oid}")).status_code == 404
    queue = (await admin.get(f"{API}/admin/opportunities", params={"status": "pending"})).json()["items"]
    assert queue[0]["id"] == oid and queue[0]["open_reports"] == 3
    assert "Hidden automatically after 3 reports" in queue[0]["flag_reason"]

    # admin page lists reports with job, reporter and poster
    reports = (await admin.get(f"{API}/admin/reports")).json()["items"]
    assert len(reports) == 3 and reports[0]["reports_for_job"] == 3
    assert reports[0]["poster"]["email"] == "hr@company.pk"

    # dismiss one, then block the poster: every open report is settled, poster suspended
    r = await admin.patch(f"{API}/admin/reports/{reports[0]['id']}", json={"action": "dismiss"})
    assert r.json()["status"] == "dismissed" and r.json()["reports_for_job"] == 2
    r = await admin.patch(f"{API}/admin/reports/{reports[1]['id']}", json={"action": "block_poster"})
    assert r.status_code == 200 and r.json()["status"] == "action_taken"
    assert r.json()["opportunity"]["status"] == "rejected"
    assert (await admin.get(f"{API}/admin/reports")).json()["items"] == []
    # suspended company is logged out and cannot log in
    assert (await company.get(f"{API}/auth/me")).status_code == 401
    r = await login(make_client(), "hr@company.pk", "Password123")
    assert r.status_code == 403 and "suspended" in r.json()["detail"]


# ---- #64 expiry, #22 edit / close / repost ----

async def test_expire_close_edit_and_repost(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    oid = await _post_and_approve(company, admin, deadline=str(today_local() + timedelta(days=3)))

    # deadline passes: admin dashboard visit expires it
    async with SessionLocal() as s:
        await s.execute(update(Opportunity).values(deadline=today_local() - timedelta(days=1)))
        await s.commit()
    await admin.get(f"{API}/admin/stats")
    mine = (await company.get(f"{API}/opportunities/mine/{oid}")).json()
    assert mine["status"] == "expired"
    # re-posting needs a new deadline first
    assert (await company.post(f"{API}/opportunities/mine/{oid}/repost")).status_code == 400

    # edit: goes back to pending, invisible until approved again
    new = opportunity_payload(title="React Developer (updated)", deadline=str(today_local() + timedelta(days=10)))
    r = await company.patch(f"{API}/opportunities/mine/{oid}", json=new)
    assert r.status_code == 200 and r.json()["status"] == "pending" and r.json()["title"] == "React Developer (updated)"
    assert (await client.get(f"{API}/opportunities/{oid}")).status_code == 404
    await admin.patch(f"{API}/admin/opportunities/{oid}", json={"action": "approve"})
    assert (await client.get(f"{API}/opportunities/{oid}")).status_code == 200

    # close: off the public list at once; repost sends it back for review
    r = await company.post(f"{API}/opportunities/mine/{oid}/close")
    assert r.json()["status"] == "closed"
    assert (await client.get(f"{API}/opportunities/{oid}")).status_code == 404
    r = await company.post(f"{API}/opportunities/mine/{oid}/repost")
    assert r.json()["status"] == "pending"

    # another company cannot see or touch it
    other = await active_company(make_client, admin, email="hr@other.pk")
    assert (await other.get(f"{API}/opportunities/mine/{oid}")).status_code == 404
    assert (await other.post(f"{API}/opportunities/mine/{oid}/close")).status_code == 404


async def test_rejected_post_can_be_fixed_and_resubmitted(make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    oid = (await company.post(f"{API}/opportunities", json=opportunity_payload())).json()["id"]
    await admin.patch(f"{API}/admin/opportunities/{oid}", json={"action": "reject", "reason": "Add a real apply link"})
    mine = (await company.get(f"{API}/opportunities/mine/{oid}")).json()
    assert mine["status"] == "rejected" and mine["reject_reason"] == "Add a real apply link"
    r = await company.patch(f"{API}/opportunities/mine/{oid}", json=opportunity_payload(apply_link="https://swatsoft.pk/apply"))
    assert r.json()["status"] == "pending" and r.json()["reject_reason"] is None


async def test_sitemap_lists_only_live_posts(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    live = await _post_and_approve(company, admin)
    await company.post(f"{API}/opportunities", json=opportunity_payload(title="Still pending"))
    items = (await client.get(f"{API}/opportunities/sitemap")).json()
    assert [i["id"] for i in items] == [live]


# ---- #28 settings, #29 reset ----

async def test_change_password_logs_out_other_devices(make_client: Any) -> None:
    a = make_client()
    await a.post(f"{API}/auth/register", json=register_payload())
    b = make_client()
    assert (await login(b, "ali@test.pk", "Password123")).status_code == 200

    r = await a.post(f"{API}/users/me/password", json={"current_password": "wrong", "new_password": "NewPass123"})
    assert r.status_code == 400
    r = await a.post(f"{API}/users/me/password", json={"current_password": "Password123", "new_password": "Password123"})
    assert r.status_code == 400
    r = await a.post(f"{API}/users/me/password", json={"current_password": "Password123", "new_password": "NewPass123"})
    assert r.status_code == 200
    # this browser keeps working (fresh cookies); the other device can no longer refresh
    assert (await a.get(f"{API}/auth/me")).status_code == 200
    assert (await b.post(f"{API}/auth/refresh")).status_code == 401
    assert (await login(make_client(), "ali@test.pk", "NewPass123")).status_code == 200


async def test_delete_account(make_client: Any) -> None:
    a = make_client()
    await a.post(f"{API}/auth/register", json=register_payload())
    r = await a.request("DELETE", f"{API}/users/me", json={"password": "wrong", "confirm": "DELETE"})
    assert r.status_code == 400
    r = await a.request("DELETE", f"{API}/users/me", json={"password": "Password123", "confirm": "nope"})
    assert r.status_code == 422
    r = await a.request("DELETE", f"{API}/users/me", json={"password": "Password123", "confirm": "DELETE"})
    assert r.status_code == 204
    assert (await login(make_client(), "ali@test.pk", "Password123")).status_code == 401
    # the email can be used again
    r = await make_client().post(f"{API}/auth/register", json=register_payload())
    assert r.status_code == 201


async def test_admin_cannot_delete_own_account(make_client: Any) -> None:
    admin = await admin_client(make_client)
    r = await admin.request("DELETE", f"{API}/users/me", json={"password": "AdminPass123", "confirm": "DELETE"})
    assert r.status_code == 403


async def test_reset_password_link_works_once(client: httpx.AsyncClient, make_client: Any) -> None:
    a = make_client()
    user = (await a.post(f"{API}/auth/register", json=register_payload())).json()["user"]
    import uuid

    from app.core.security import password_fingerprint
    from app.repositories.user_repo import UserRepository

    async with SessionLocal() as s:
        u = await UserRepository(s).get(uuid.UUID(user["id"]))
        assert u is not None
        token = create_token(u.id, "reset", 30, {"pwh": password_fingerprint(u.password_hash)})

    r = await client.post(f"{API}/auth/reset-password", json={"token": token, "password": "Fresh1234"})
    assert r.status_code == 200
    # used once: the fingerprint no longer matches
    r = await client.post(f"{API}/auth/reset-password", json={"token": token, "password": "Other1234"})
    assert r.status_code == 400
    # old sessions ended, new password works
    assert (await a.post(f"{API}/auth/refresh")).status_code == 401
    assert (await login(make_client(), "ali@test.pk", "Fresh1234")).status_code == 200
    # garbage token
    r = await client.post(f"{API}/auth/reset-password", json={"token": "x" * 40, "password": "Fresh1234"})
    assert r.status_code == 400


# ---- #8 messages, #21 suspend + announcements ----

async def test_message_handled_toggle(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    await client.post(
        f"{API}/contact",
        json={"name": "Sara", "email": "sara@test.pk", "subject": "Hello", "message": "I want to partner.", "website": ""},
    )
    msgs = (await admin.get(f"{API}/admin/messages")).json()["items"]
    assert msgs[0]["handled"] is False
    assert (await admin.get(f"{API}/admin/stats")).json()["unhandled_messages"] == 1
    r = await admin.patch(f"{API}/admin/messages/{msgs[0]['id']}", json={"handled": True})
    assert r.json()["handled"] is True
    assert (await admin.get(f"{API}/admin/stats")).json()["unhandled_messages"] == 0


async def test_suspend_and_reactivate_member(make_client: Any) -> None:
    admin = await admin_client(make_client)
    member = await _member(make_client, "m@test.pk")
    uid = (await member.get(f"{API}/auth/me")).json()["id"]
    r = await admin.patch(f"{API}/admin/users/{uid}/status", json={"status": "suspended"})
    assert r.json()["status"] == "suspended"
    assert (await member.get(f"{API}/auth/me")).status_code == 401
    assert (await login(make_client(), "m@test.pk", "Password123")).status_code == 403
    r = await admin.patch(f"{API}/admin/users/{uid}/status", json={"status": "active"})
    assert r.json()["status"] == "active"
    assert (await login(make_client(), "m@test.pk", "Password123")).status_code == 200
    # members cannot use admin tools
    assert (await member.patch(f"{API}/admin/users/{uid}/status", json={"status": "active"})).status_code in (401, 403)


async def test_announcement_bar(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    assert (await client.get(f"{API}/announcement")).json() is None
    a = (await admin.post(f"{API}/admin/announcements", json={"message": "Online session tomorrow", "link": "/opportunities"})).json()
    assert (await client.get(f"{API}/announcement")).json()["message"] == "Online session tomorrow"
    # Fix List 2 #9: a second active one runs alongside the first (news ticker), newest first
    await admin.post(f"{API}/admin/announcements", json={"message": "Hackathon registration open"})
    assert (await client.get(f"{API}/announcement")).json()["message"] == "Hackathon registration open"
    assert [x["message"] for x in (await client.get(f"{API}/announcements")).json()] == [
        "Hackathon registration open", "Online session tomorrow"]
    listed = (await admin.get(f"{API}/admin/announcements")).json()
    assert [x["is_active"] for x in listed] == [True, True]
    # at most five at once
    for i in range(3):
        assert (await admin.post(f"{API}/admin/announcements", json={"message": f"Extra news {i}"})).status_code == 201
    assert (await admin.post(f"{API}/admin/announcements", json={"message": "One too many"})).status_code == 400
    for x in (await admin.get(f"{API}/admin/announcements")).json()[:3]:
        await admin.patch(f"{API}/admin/announcements/{x['id']}", json={"message": x["message"], "is_active": False})
    listed = (await admin.get(f"{API}/admin/announcements")).json()[3:]
    assert [x["message"] for x in listed] == ["Hackathon registration open", "Online session tomorrow"]
    # bad link rejected
    r = await admin.post(f"{API}/admin/announcements", json={"message": "Hi there", "link": "javascript:alert(1)"})
    assert r.status_code == 422
    # close them
    for x in listed:
        r = await admin.patch(f"{API}/admin/announcements/{x['id']}", json={"message": x["message"], "is_active": False})
        assert r.json()["is_active"] is False
    assert (await client.get(f"{API}/announcement")).json() is None
    assert (await client.get(f"{API}/announcements")).json() == []
    assert (await admin.delete(f"{API}/admin/announcements/{a['id']}")).status_code == 204
