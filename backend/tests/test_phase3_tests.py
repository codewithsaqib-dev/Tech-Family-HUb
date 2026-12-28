"""Phase 3: skill tests (#43), job tests and badges."""

from typing import Any

from tests.conftest import API, active_company, admin_client, opportunity_payload
from tests.test_phase3_career import member


def make_test(n: int = 10, **kw: Any) -> dict[str, Any]:
    return {
        "title": "Python basics", "skill": "Python", "level": "beginner", "time_limit_min": 10, "pass_mark": 70,
        "questions": [
            {"q": f"Question number {i}?", "options": [f"right {i}", f"wrong a{i}", f"wrong b{i}", f"wrong c{i}"], "answer": 0}
            for i in range(n)
        ],
        **kw,
    }


async def answer(c: Any, attempt: dict[str, Any], right: int) -> dict[str, Any]:
    answers = []
    for q in attempt["questions"]:
        idx = next(i for i, o in enumerate(q["options"]) if o.startswith("right"))
        answers.append(idx if len(answers) < right else (idx + 1) % 4)
    r = await c.post(f"{API}/tests/attempts/{attempt['id']}/submit", json={"answers": answers})
    assert r.status_code == 200, r.text
    return r.json()


async def test_skill_test_lifecycle(make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    assert (await company.post(f"{API}/tests", json=make_test(n=9))).status_code == 422  # min 10

    r = await company.post(f"{API}/tests", json=make_test())
    assert r.status_code == 201 and r.json()["status"] == "pending", r.text
    tid = r.json()["id"]
    assert (await make_client().get(f"{API}/tests")).json() == []
    # Students and unverified professionals can't create tests.
    ali = await member(make_client)
    assert (await ali.post(f"{API}/tests", json=make_test())).status_code == 403

    assert len((await admin.get(f"{API}/admin/tests")).json()) == 1
    r = await admin.patch(f"{API}/admin/tests/{tid}", json={"action": "approve"})
    assert r.json()["status"] == "approved"

    # Attempt: shuffled, answers hidden, fail -> wait 7 days.
    r = await ali.post(f"{API}/tests/{tid}/start")
    attempt = r.json()
    assert len(attempt["questions"]) == 10 and "answer" not in attempt["questions"][0]
    res = await answer(ali, attempt, right=5)
    assert res["score"] == 50 and res["passed"] is False
    detail = (await ali.get(f"{API}/tests/{tid}")).json()
    assert detail["retake_after"] is not None
    assert (await ali.post(f"{API}/tests/{tid}/start")).status_code == 400

    # Another member passes -> badge on public profile, can apply to a job that needs the test.
    sara = await member(make_client, "sara@test.pk")
    res = await answer(sara, (await sara.post(f"{API}/tests/{tid}/start")).json(), right=8)
    assert res["passed"] is True and res["score"] == 80
    await sara.patch(f"{API}/career", json={"username": "sara-k", "is_public": True})
    assert "Python Verified" in (await make_client().get(f"{API}/people/sara-k")).json()["badges"]

    job = opportunity_payload(hiring_process="test", test_id=tid)
    r = await company.post(f"{API}/opportunities", json=job)
    assert r.status_code == 201, r.text
    oid = r.json()["id"]
    await admin.patch(f"{API}/admin/opportunities/{oid}", json={"action": "approve"})
    assert (await ali.post(f"{API}/opportunities/{oid}/apply", json={})).status_code == 400
    r = await sara.post(f"{API}/opportunities/{oid}/apply", json={})
    assert r.status_code == 200 and r.json()["test_score"] == 80 and r.json()["status"] == "test_taken"
    assert (await company.get(f"{API}/opportunities/mine/{oid}/applicants")).json()[0]["test_score"] == 80

    # A job can't use another company's test.
    other = await active_company(make_client, admin, email="hr@other.pk")
    assert (await other.post(f"{API}/opportunities", json=opportunity_payload(title="X dev", hiring_process="test", test_id=tid))).status_code == 400
    own = (await company.get(f"{API}/tests/mine")).json()
    assert own[0]["attempts"] == 2 and own[0]["pass_rate"] == 50
