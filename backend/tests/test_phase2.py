"""Fix-list phase 2: admin team permissions (#9), audit log (#108), insights (#21), bulk (#112), analytics (#15)."""

from typing import Any

import httpx

from tests.conftest import API, active_company, admin_client, login, opportunity_payload, register_payload


async def _make_admin(
    super_admin: httpx.AsyncClient, email: str, role_name: str, role_permissions: list[str] | None = None,
    permissions: list[str] | None = None,
) -> dict[str, Any]:
    r = await super_admin.post(
        f"{API}/admin/admins",
        json={"full_name": "Kamran Khan", "email": email, "password": "Founder123", "role_name": role_name,
              "role_permissions": role_permissions, "permissions": permissions or []},
    )
    assert r.status_code == 201, r.text
    return r.json()


async def test_super_admin_manages_team_and_permissions_are_enforced(make_client: Any) -> None:
    """#9, Fix List 2 #2: roles the Super Admin types, exact permissions, extra permissions per person."""
    sa = await admin_client(make_client)
    me = (await sa.get(f"{API}/auth/me")).json()
    assert me["is_super_admin"] is True
    catalog = (await sa.get(f"{API}/admin/permission-catalog")).json()
    assert {a["area"] for a in catalog} >= {"opportunities", "companies", "members", "events", "content"}

    # a new role name typed while adding the person makes the role
    kamran = await _make_admin(
        sa, "kamran@techfamilyhub.com", "Moderator", ["opportunities.view", "opportunities.approve", "reports.view"]
    )
    assert kamran["role_title"] == "Moderator" and kamran["is_super_admin"] is False
    assert kamran["admin_permissions"] == ["opportunities.approve", "opportunities.view", "reports.view"]
    roles = (await sa.get(f"{API}/admin/roles")).json()
    assert [(r["name"], r["members"]) for r in roles] == [("Moderator", 1)]
    # duplicate email
    r = await sa.post(
        f"{API}/admin/admins",
        json={"full_name": "X Y", "email": "KAMRAN@techfamilyhub.com", "password": "Founder123", "role_name": "Admin"},
    )
    assert r.status_code == 409
    # unknown permission rejected
    r = await sa.post(
        f"{API}/admin/admins",
        json={"full_name": "X Y", "email": "x@techfamilyhub.com", "password": "Founder123", "role_name": "Salesman",
              "role_permissions": ["everything"]},
    )
    assert r.status_code == 400

    k = make_client()
    assert (await login(k, "kamran@techfamilyhub.com", "Founder123")).status_code == 200
    # allowed areas
    assert (await k.get(f"{API}/admin/opportunities")).status_code == 200
    assert (await k.get(f"{API}/admin/reports")).status_code == 200
    assert (await k.get(f"{API}/admin/stats")).status_code == 200
    # not allowed
    for path in ("/admin/users", "/admin/users/export", "/admin/messages", "/admin/announcements", "/admin/admins",
                 "/admin/activity", "/admin/roles", "/admin/opportunities/export"):
        assert (await k.get(f"{API}{path}")).status_code == 403, path
    # exact actions inside an area: may approve, may not reject, pin or bulk
    company = await active_company(make_client, sa)
    oid = (await company.post(f"{API}/opportunities", json=opportunity_payload())).json()["id"]
    r = await k.patch(f"{API}/admin/opportunities/{oid}", json={"action": "reject", "reason": "Looks fake to me"})
    assert r.status_code == 403
    assert (await k.patch(f"{API}/admin/opportunities/{oid}", json={"action": "approve"})).status_code == 200
    assert (await k.patch(f"{API}/admin/opportunities/{oid}/pin", json={"pinned": True})).status_code == 403
    assert (await k.post(f"{API}/admin/opportunities/bulk", json={"ids": [oid], "action": "approve"})).status_code == 403
    assert (await k.delete(f"{API}/admin/opportunities/{oid}")).status_code == 403
    # cannot create team members or roles
    r = await k.post(f"{API}/admin/admins", json={"full_name": "A B", "email": "a@b.pk", "password": "Founder123", "role_name": "Admin"})
    assert r.status_code == 403
    assert (await k.post(f"{API}/admin/roles", json={"name": "Boss", "permissions": []})).status_code == 403

    # changing the ROLE changes everyone with it: messages allowed now, reports not
    role_id = roles[0]["id"]
    r = await sa.patch(f"{API}/admin/roles/{role_id}", json={"name": "Moderator", "permissions": ["messages.view"]})
    assert r.status_code == 200
    assert (await k.get(f"{API}/admin/messages")).status_code == 200
    assert (await k.get(f"{API}/admin/reports")).status_code == 403
    # one person can get an extra permission on top of the role
    r = await sa.patch(f"{API}/admin/admins/{kamran['id']}", json={"role_name": "Moderator", "permissions": ["reports.view"]})
    assert r.json()["admin_permissions"] == ["messages.view", "reports.view"]
    assert r.json()["extra_permissions"] == ["reports.view"]
    assert (await k.get(f"{API}/admin/reports")).status_code == 200
    # a role in use cannot be deleted
    assert (await sa.delete(f"{API}/admin/roles/{role_id}")).status_code == 400
    # Super Admin deletes the post with his own rights
    assert (await sa.delete(f"{API}/admin/opportunities/{oid}")).status_code == 204

    # super admin cannot be edited through the team endpoints
    r = await sa.patch(f"{API}/admin/admins/{me['id']}", json={"role_name": "Admin"})
    assert r.status_code == 400

    # reset password logs them out; suspend blocks login; remove deletes
    r = await sa.post(f"{API}/admin/admins/{kamran['id']}/password", json={"password": "NewFounder123"})
    assert r.status_code == 200
    assert (await k.post(f"{API}/auth/refresh")).status_code == 401
    r = await sa.patch(f"{API}/admin/admins/{kamran['id']}", json={"role_name": "Moderator", "status": "suspended"})
    assert r.json()["status"] == "suspended"
    assert (await login(make_client(), "kamran@techfamilyhub.com", "NewFounder123")).status_code == 403
    assert (await sa.delete(f"{API}/admin/admins/{kamran['id']}")).status_code == 204
    assert len((await sa.get(f"{API}/admin/admins")).json()) == 1
    # now the role is free and can be deleted
    assert (await sa.delete(f"{API}/admin/roles/{role_id}")).json() == []


async def test_audit_log_records_who_did_what(make_client: Any) -> None:
    sa = await admin_client(make_client)
    company = await active_company(make_client, sa)
    oid = (await company.post(f"{API}/opportunities", json=opportunity_payload())).json()["id"]
    await sa.patch(f"{API}/admin/opportunities/{oid}", json={"action": "approve"})
    await sa.get(f"{API}/admin/users/export")
    log = (await sa.get(f"{API}/admin/activity")).json()["items"]
    actions = [x["action"] for x in log]
    assert actions[:3] == ["members.export", "opportunity.approve", "company.approve"]
    assert log[1]["admin_name"] == "Admin" and "React Developer" in log[1]["summary"]
    # filter by admin
    me = (await sa.get(f"{API}/auth/me")).json()
    assert len((await sa.get(f"{API}/admin/activity", params={"admin_id": me["id"]})).json()["items"]) == 3


async def test_bulk_review(make_client: Any) -> None:
    sa = await admin_client(make_client)
    company = await active_company(make_client, sa)
    ids = [(await company.post(f"{API}/opportunities", json=opportunity_payload(title=f"Job {i}"))).json()["id"] for i in range(3)]
    r = await sa.post(f"{API}/admin/opportunities/bulk", json={"ids": ids[:2], "action": "approve"})
    assert r.json() == {"updated": 2, "skipped": 0}
    # approving again: skipped; reject needs a reason
    r = await sa.post(f"{API}/admin/opportunities/bulk", json={"ids": ids, "action": "approve"})
    assert r.json() == {"updated": 1, "skipped": 2}
    assert (await sa.post(f"{API}/admin/opportunities/bulk", json={"ids": ids, "action": "reject"})).status_code == 422
    r = await sa.post(f"{API}/admin/opportunities/bulk", json={"ids": ids, "action": "reject", "reason": "Duplicate posts"})
    assert r.json()["updated"] == 3
    assert (await sa.post(f"{API}/admin/opportunities/bulk", json={"ids": [], "action": "approve"})).status_code == 422


async def test_insights(make_client: Any) -> None:
    sa = await admin_client(make_client)
    for i, city in enumerate(["Mingora", "mingora ", "Peshawar"]):
        payload = register_payload(email=f"u{i}@test.pk")
        payload["profile"]["city"] = city
        r = await make_client().post(f"{API}/auth/register", json=payload)
        assert r.status_code == 201, r.text
    data = (await sa.get(f"{API}/admin/insights")).json()
    assert len(data["joins_by_day"]) == 30 and data["joins_by_day"][-1]["count"] == 3
    assert data["joined_last_7_days"] == 3
    assert data["top_cities"][0] == {"label": "Mingora", "count": 2}
    assert data["top_fields"][0]["count"] == 3


async def test_company_analytics_counts(make_client: Any) -> None:
    sa = await admin_client(make_client)
    company = await active_company(make_client, sa)
    oid = (await company.post(f"{API}/opportunities", json=opportunity_payload())).json()["id"]
    await sa.patch(f"{API}/admin/opportunities/{oid}", json={"action": "approve"})
    for i in range(2):
        m = make_client()
        await m.post(f"{API}/auth/register", json=register_payload(email=f"s{i}@test.pk"))
        await m.post(f"{API}/opportunities/{oid}/apply-click")
        if i == 0:
            await m.post(f"{API}/opportunities/{oid}/save")
    mine = (await company.get(f"{API}/opportunities/mine")).json()["items"][0]
    assert mine["apply_clicks"] == 2 and mine["saves"] == 1
