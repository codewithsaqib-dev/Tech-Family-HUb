from datetime import timedelta
from typing import Any

import httpx
from sqlalchemy import update

from app.core.clock import today_local
from app.core.database import SessionLocal
from app.models import Opportunity
from tests.conftest import API, active_company, admin_client, opportunity_payload, register_payload


async def _post_and_approve(company: httpx.AsyncClient, admin: httpx.AsyncClient, **kw: Any) -> str:
    r = await company.post(f"{API}/opportunities", json=opportunity_payload(**kw))
    assert r.status_code == 201, r.text
    oid = r.json()["id"]
    r = await admin.patch(f"{API}/admin/opportunities/{oid}", json={"action": "approve"})
    assert r.status_code == 200, r.text
    return oid


async def test_pending_company_cannot_post(client: httpx.AsyncClient) -> None:
    await client.post(f"{API}/auth/register", json=register_payload(email="hr@co.pk", role="company"))
    r = await client.post(f"{API}/opportunities", json=opportunity_payload())
    assert r.status_code == 403
    assert "awaiting admin approval" in r.json()["detail"]


async def test_members_cannot_post(client: httpx.AsyncClient) -> None:
    await client.post(f"{API}/auth/register", json=register_payload())
    assert (await client.post(f"{API}/opportunities", json=opportunity_payload())).status_code == 403


async def test_client_role_can_post_without_verification(client: httpx.AsyncClient) -> None:
    r = await client.post(f"{API}/auth/register", json=register_payload(email="boss@biz.pk", role="client"))
    assert r.json()["user"]["status"] == "active"
    assert (await client.post(f"{API}/opportunities", json=opportunity_payload())).status_code == 201


async def test_submit_review_publish_flow(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)

    r = await company.post(f"{API}/opportunities", json=opportunity_payload(location="Lahore or Remote", is_remote=False))
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "pending" and body["is_remote"] is True
    oid = body["id"]

    # pending is invisible to the public
    assert (await client.get(f"{API}/opportunities")).json()["items"] == []
    assert (await client.get(f"{API}/opportunities/{oid}")).status_code == 404

    # admin queue shows it with the poster
    queue = (await admin.get(f"{API}/admin/opportunities", params={"status": "pending"})).json()["items"]
    assert [o["id"] for o in queue] == [oid] and queue[0]["posted_by"]["email"] == "hr@company.pk"

    # reject needs a reason
    r = await admin.patch(f"{API}/admin/opportunities/{oid}", json={"action": "reject"})
    assert r.status_code == 422
    r = await admin.patch(f"{API}/admin/opportunities/{oid}", json={"action": "reject", "reason": "Missing salary"})
    assert r.status_code == 200 and r.json()["reject_reason"] == "Missing salary"
    mine = (await company.get(f"{API}/opportunities/mine")).json()["items"]
    assert mine[0]["status"] == "rejected" and mine[0]["reject_reason"] == "Missing salary"

    # approve → public
    r = await admin.patch(f"{API}/admin/opportunities/{oid}", json={"action": "approve"})
    assert r.status_code == 200 and r.json()["reject_reason"] is None
    items = (await client.get(f"{API}/opportunities")).json()["items"]
    assert [o["id"] for o in items] == [oid]
    assert "contact_email" not in items[0] and "status" not in items[0]  # no private fields in public list


async def test_filters_search_and_deadline(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    await _post_and_approve(company, admin, title="React Developer", type="job", field="web_mobile", location="Remote")
    await _post_and_approve(company, admin, title="AI Intern", type="internship", field="ai", location="Islamabad", is_remote=False)
    old = await _post_and_approve(company, admin, title="Old Network Job", type="job", field="networking", location="Peshawar", is_remote=False)

    async with SessionLocal() as s:  # push one deadline into the past
        await s.execute(update(Opportunity).where(Opportunity.title == "Old Network Job").values(deadline=today_local() - timedelta(days=1)))
        await s.commit()

    def titles(r: httpx.Response) -> set[str]:
        return {o["title"] for o in r.json()["items"]}

    assert titles(await client.get(f"{API}/opportunities")) == {"React Developer", "AI Intern"}
    assert titles(await client.get(f"{API}/opportunities", params={"type": "internship"})) == {"AI Intern"}
    assert titles(await client.get(f"{API}/opportunities", params={"field": "web_mobile"})) == {"React Developer"}
    assert titles(await client.get(f"{API}/opportunities", params={"remote": "true"})) == {"React Developer"}
    assert titles(await client.get(f"{API}/opportunities", params={"remote": "false"})) == {"AI Intern"}
    assert titles(await client.get(f"{API}/opportunities", params={"q": "intern"})) == {"AI Intern"}
    assert titles(await client.get(f"{API}/opportunities", params={"q": "100%_"})) == set()
    assert (await client.get(f"{API}/opportunities/{old}")).status_code == 404
    assert (await client.get(f"{API}/opportunities", params={"type": "nope"})).status_code == 422


async def test_cursor_pagination(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    for i in range(5):
        await _post_and_approve(company, admin, title=f"Job {i}")

    seen: list[str] = []
    cursor = None
    while True:
        params: dict[str, Any] = {"limit": 2}
        if cursor:
            params["cursor"] = cursor
        page = (await client.get(f"{API}/opportunities", params=params)).json()
        seen += [o["title"] for o in page["items"]]
        cursor = page["next_cursor"]
        if not cursor:
            break
    assert seen == [f"Job {i}" for i in reversed(range(5))]  # newest first, no gaps, no repeats
    assert (await client.get(f"{API}/opportunities", params={"cursor": "garbage"})).status_code == 400


async def test_save_and_apply_click(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    oid = await _post_and_approve(company, admin)

    # anonymous: list works, saving needs login
    assert (await client.post(f"{API}/opportunities/{oid}/save")).status_code == 401

    await client.post(f"{API}/auth/register", json=register_payload())
    assert (await client.post(f"{API}/opportunities/{oid}/save")).status_code == 204
    assert (await client.post(f"{API}/opportunities/{oid}/save")).status_code == 204  # idempotent
    assert (await client.get(f"{API}/opportunities")).json()["items"][0]["is_saved"] is True

    saved = (await client.get(f"{API}/users/me/saved")).json()["items"]
    assert [s["opportunity"]["id"] for s in saved] == [oid]

    assert (await client.post(f"{API}/opportunities/{oid}/apply-click")).status_code == 204
    assert (await client.post(f"{API}/opportunities/{oid}/apply-click")).status_code == 204
    apps = (await client.get(f"{API}/users/me/applications")).json()["items"]
    assert len(apps) == 1 and apps[0]["opportunity"]["id"] == oid

    assert (await client.delete(f"{API}/opportunities/{oid}/save")).status_code == 204
    assert (await client.get(f"{API}/users/me/saved")).json()["items"] == []


async def test_admin_tools(client: httpx.AsyncClient, make_client: Any) -> None:
    admin = await admin_client(make_client)
    await client.post(f"{API}/auth/register", json=register_payload(full_name="=HYPERLINK(evil)"))
    await make_client().post(f"{API}/auth/register", json=register_payload(email="hr@new.pk", role="company"))
    await client.post(
        f"{API}/contact", json={"name": "Sara", "email": "sara@test.pk", "subject": "Hackathon", "message": "Let us run one together."}
    )

    stats = (await admin.get(f"{API}/admin/stats")).json()
    assert stats["members"] == 2 and stats["pending_companies"] == 1 and stats["messages"] == 1
    assert stats["members_by_role"]["student"] == 1

    pending = (await admin.get(f"{API}/admin/users", params={"role": "company", "status": "pending_verification"})).json()
    assert [u["email"] for u in pending["items"]] == ["hr@new.pk"]
    found = (await admin.get(f"{API}/admin/users", params={"q": "HR@NEW"})).json()["items"]
    assert [u["email"] for u in found] == ["hr@new.pk"]

    r = await admin.get(f"{API}/admin/users/export")
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    assert "'=HYPERLINK(evil)" in r.text  # formula injection neutralised
    assert "hr@new.pk" in r.text

    msgs = (await admin.get(f"{API}/admin/messages")).json()["items"]
    assert msgs[0]["subject"] == "Hackathon"

    public = (await client.get(f"{API}/stats")).json()
    assert public == {"members": 2, "cities": 1, "fields": 14}


async def test_contact_validation_and_rate_limit(client: httpx.AsyncClient) -> None:
    good = {"name": "Sara", "email": "sara@test.pk", "subject": "Hello", "message": "A message long enough."}
    assert (await client.post(f"{API}/contact", json={**good, "website": "bot"})).status_code == 422
    assert (await client.post(f"{API}/contact", json={**good, "message": "short"})).status_code == 422
    # Invalid attempts count too (bots), so 3 of the 5 allowed remain.
    codes = [(await client.post(f"{API}/contact", json=good)).status_code for _ in range(4)]
    assert codes == [201] * 3 + [429]
