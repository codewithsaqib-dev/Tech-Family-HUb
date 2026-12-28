"""Phase 3 events: registration, volunteers, QR check-in, certificates, hackathons."""

from datetime import UTC, datetime, timedelta
from typing import Any

from tests.conftest import API, admin_client
from tests.test_phase3_career import member


def event(**kw: Any) -> dict[str, Any]:
    start = datetime.now(UTC) + timedelta(days=3)
    return {"slug": "react-workshop", "title": "React workshop in Swat", "kind": "workshop", "description": "Hands-on React basics for beginners.",
            "starts_at": start.isoformat(), "ends_at": (start + timedelta(hours=3)).isoformat(), "location": "University of Swat",
            "city": "Mingora", "online_link": "https://meet.google.com/abc", "capacity": 2, "status": "published", "volunteers_needed": True, **kw}


async def test_event_flow(make_client: Any) -> None:
    admin = await admin_client(make_client)
    e = (await admin.post(f"{API}/admin/events", json=event())).json()
    assert e["registered"] == 0
    ali = await member(make_client)
    assert (await make_client().get(f"{API}/events/react-workshop")).json()["online_link"] is None
    r = (await ali.post(f"{API}/events/react-workshop/register", json={})).json()
    assert r["me"]["checkin_code"] and r["online_link"]
    await (await member(make_client, "b@test.pk")).post(f"{API}/events/react-workshop/register", json={})
    c = await member(make_client, "c@test.pk")
    assert (await c.post(f"{API}/events/react-workshop/register", json={})).status_code == 400  # full
    assert (await c.post(f"{API}/events/react-workshop/register", json={"role": "volunteer", "note": "I can help at the door"})).status_code == 200
    regs = (await admin.get(f"{API}/admin/events/{e['id']}/registrations")).json()
    assert len(regs) == 3

    res = (await admin.post(f"{API}/admin/events/{e['id']}/checkin", json={"code": "THF-" + r["me"]["checkin_code"]})).json()
    assert res["name"] == "Ali Khan" and res["already"] is False
    assert (await admin.post(f"{API}/admin/events/{e['id']}/checkin", json={"code": r["me"]["checkin_code"]})).json()["already"] is True
    mine = (await ali.get(f"{API}/events/react-workshop")).json()["me"]
    cert = (await make_client().get(f"{API}/certificates/{mine['certificate_code']}")).json()
    assert cert["name"] == "Ali Khan" and cert["event_title"] == "React workshop in Swat"
    assert (await ali.get(f"{API}/leaderboard")).json()["my_points"] == 5


async def test_hackathon(make_client: Any) -> None:
    admin = await admin_client(make_client)
    h = (await admin.post(f"{API}/admin/events", json=event(slug="swat-hack", kind="hackathon", capacity=None))).json()
    ali = await member(make_client)
    sara = await member(make_client, "sara@test.pk")
    assert (await ali.post(f"{API}/events/swat-hack/teams", json={"name": "Coders"})).status_code == 403
    for c in (ali, sara):
        await c.post(f"{API}/events/swat-hack/register", json={})
    teams = (await ali.post(f"{API}/events/swat-hack/teams", json={"name": "Coders"})).json()
    code = teams[0]["join_code"]
    teams = (await sara.post(f"{API}/events/swat-hack/teams/join", json={"code": code})).json()
    assert len(teams[0]["members"]) == 1
    assert (await sara.post(f"{API}/events/swat-hack/submission", json={"project_title": "Kisan App", "project_description": "Helps farmers sell crops directly."})).status_code == 403
    await ali.post(f"{API}/events/swat-hack/submission", json={"project_title": "Kisan App", "project_description": "Helps farmers sell crops directly.", "repo_url": "https://github.com/x/kisan"})
    judge = await member(make_client, "judge@test.pk", role="professional")
    await admin.post(f"{API}/admin/events/{h['id']}/judges", json={"email": "judge@test.pk"})
    tid = teams[0]["id"]
    assert (await ali.post(f"{API}/teams/{tid}/score", json={"score": 100})).status_code == 403
    assert (await judge.post(f"{API}/teams/{tid}/score", json={"score": 88, "comment": "Great idea"})).status_code == 204
    assert (await make_client().get(f"{API}/events/swat-hack/teams")).json()[0]["average"] is None
    await admin.post(f"{API}/admin/events/{h['id']}/results", json={"on": True})
    t = (await make_client().get(f"{API}/events/swat-hack/teams")).json()[0]
    assert t["average"] == 88.0 and t["rank"] == 1
