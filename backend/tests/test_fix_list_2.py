"""Fix List 2 (10 Dec 2026): sign-up phone and level (#15), email change (#4), two-factor optional (#3),
company profile percentage, follow-up list and approval as the admin's own decision (#18), and the new features
#21-#27 (scam checker, CV review, interview experiences, internship certificates, university leaderboard,
daily streak, events map)."""

import io
from datetime import UTC, date, datetime, timedelta
from typing import Any

import httpx

from tests.conftest import API, active_company, admin_client, login, opportunity_payload, register_payload
from tests.test_phase3_jobs import full_profile


async def _member(make_client: Any, email: str = "ali@test.pk", **profile: Any) -> httpx.AsyncClient:
    c = make_client()
    p = register_payload(email=email)
    p["profile"].update(profile)
    r = await c.post(f"{API}/auth/register", json=p)
    assert r.status_code == 201, r.text
    return c


# ---------------- #15 sign-up ----------------
async def test_signup_needs_phone_and_whatsapp_and_level_is_per_job(make_client: Any) -> None:
    c = make_client()
    p = register_payload()
    p["profile"]["phone"] = None
    assert (await c.post(f"{API}/auth/register", json=p)).status_code == 422
    p = register_payload()
    p["profile"]["whatsapp"] = ""
    assert (await c.post(f"{API}/auth/register", json=p)).status_code == 422
    # Members must still choose a level.
    p = register_payload()
    p["profile"].pop("level")
    assert (await c.post(f"{API}/auth/register", json=p)).status_code == 422

    # Companies give no level and no "I'm looking for".
    p = register_payload(email="hr@co.pk", role="company")
    p["profile"].pop("level")
    p["profile"]["looking_for"] = []
    r = await c.post(f"{API}/auth/register", json=p)
    assert r.status_code == 201, r.text
    prof = r.json()["user"]["profile"]
    assert prof["level"] is None and prof["looking_for"] == ["hiring"] and prof["phone"] == "0946 712345"

    # A job carries its own level.
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin, email="jobs@co.pk")
    r = await company.post(f"{API}/opportunities", json=opportunity_payload(level="intern"))
    assert r.status_code == 201 and r.json()["level"] == "intern"
    assert (await company.post(f"{API}/opportunities", json=opportunity_payload(title="Other job", level="guru"))).status_code == 422


# ---------------- #3 and #4 ----------------
async def test_two_factor_optional_and_email_change(make_client: Any) -> None:
    admin = await admin_client(make_client)
    me = (await admin.get(f"{API}/auth/me")).json()
    assert me["two_factor_required"] is False
    company = await active_company(make_client, admin)
    assert (await company.get(f"{API}/company/profile")).status_code == 200

    ali = await _member(make_client)
    r = await ali.post(f"{API}/users/me/email", json={"new_email": "ali.new@test.pk", "password": "wrong-pass1"})
    assert r.status_code == 400
    r = await ali.post(f"{API}/users/me/email", json={"new_email": "hr@company.pk", "password": "Password123"})
    assert r.status_code == 409
    r = await ali.post(f"{API}/users/me/email", json={"new_email": "Ali.New@Test.pk", "password": "Password123"})
    assert r.status_code == 200 and r.json()["email"] == "ali.new@test.pk"
    assert (await login(make_client(), "ali@test.pk", "Password123")).status_code == 401
    assert (await login(make_client(), "ali.new@test.pk", "Password123")).status_code == 200


# ---------------- #18 company profile ----------------
async def test_company_percentage_follow_up_and_admin_decides(make_client: Any) -> None:
    admin = await admin_client(make_client)
    c = make_client()
    r = await c.post(f"{API}/auth/register", json=register_payload(email="hr@swatsoft.pk", role="company"))
    cid = r.json()["user"]["id"]
    mine = (await c.get(f"{API}/company/profile")).json()
    assert 0 <= mine["percent"] < 20 and mine["submitted_at"] is None

    # Every company is in the admin's list, also the ones that never opened the form.
    rows = (await admin.get(f"{API}/admin/companies/overview")).json()
    row = next(x for x in rows if x["id"] == cid)
    assert row["state"] == "incomplete" and row["whatsapp"] == "0300 1234567" and row["phone"] == "0946 712345"
    r = await admin.patch(f"{API}/admin/companies/{cid}/follow-up", json={"note": "Called, will finish tomorrow", "contacted": True})
    row = next(x for x in r.json() if x["id"] == cid)
    assert row["follow_up_note"] == "Called, will finish tomorrow" and row["last_contacted_at"]
    # No verification request yet: nothing to check.
    admin_bell = (await admin.get(f"{API}/notifications")).json()["items"]
    assert not any("verification" in n["title"] for n in admin_bell)

    # Part of the profile: the admin may still approve (a warning in the website, not a block).
    await c.patch(f"{API}/company/profile", json={"about": "We build websites.", "founded_year": 2019})
    assert 0 < (await c.get(f"{API}/company/profile")).json()["percent"] < 100

    # Filling the last part sends it for verification by itself, and only then the admin is told.
    r = await c.patch(f"{API}/company/profile", json=await full_profile(c))
    assert r.json()["percent"] == 100 and r.json()["submitted_at"] is not None
    admin_bell = (await admin.get(f"{API}/notifications")).json()["items"]
    assert any("ready for verification" in n["title"] for n in admin_bell)
    assert (await admin.get(f"{API}/admin/companies/overview", params={"state": "complete"})).json()[0]["id"] == cid
    assert (await admin.patch(f"{API}/admin/users/{cid}/verify", json={"approve": True})).status_code == 200


async def test_admin_can_approve_incomplete_company(make_client: Any) -> None:
    admin = await admin_client(make_client)
    c = make_client()
    r = await c.post(f"{API}/auth/register", json=register_payload(email="basic@co.pk", role="company"))
    cid = r.json()["user"]["id"]
    assert (await admin.patch(f"{API}/admin/users/{cid}/verify", json={"approve": True})).status_code == 200


# ---------------- #21 scam checker ----------------
async def test_scam_checker(make_client: Any) -> None:
    c = make_client()
    risky = (
        "URGENT hiring!! Data entry job, earn Rs 5000 daily from home. Registration fee Rs 1500 via JazzCash. "
        "Send CNIC copy on WhatsApp only. Reply within 2 hours. Contact hr.jobs@gmail.com"
    )
    r = await c.post(f"{API}/scam-check", json={"text": risky})
    assert r.status_code == 200
    out = r.json()
    assert out["verdict"] == "risky" and out["disclaimer"]
    titles = {s["title"] for s in out["signs"]}
    assert {"Asks for money", "Asks for private details", "Uses a free email address", "Pressure to answer quickly"} <= titles

    fine = (
        "Swat Soft Pvt Ltd is hiring a Junior React Developer in Mingora. Apply on https://swatsoft.pk/jobs/12 "
        "or email careers@swatsoft.pk. Interview at our office."
    )
    out = (await c.post(f"{API}/scam-check", json={"text": fine})).json()
    assert out["verdict"] == "clean", out
    out = (await c.post(f"{API}/scam-check", json={"text": "Job at careers@swatsoft.pk, apply here", "link": "https://bit.ly/x1"})).json()
    assert any(s["title"] == "Hidden link" for s in out["signs"])
    assert (await c.post(f"{API}/scam-check", json={"text": "hi"})).status_code == 422
    # Reporting needs a login and reaches the admins' contact messages.
    assert (await c.post(f"{API}/scam-check/report", json={"text": risky})).status_code == 401
    ali = await _member(make_client)
    assert (await ali.post(f"{API}/scam-check/report", json={"text": risky, "note": "Got this on WhatsApp"})).status_code == 200
    admin = await admin_client(make_client)
    msgs = (await admin.get(f"{API}/admin/messages")).json()["items"]
    assert msgs[0]["subject"] == "Scam report (job scam checker)"


# ---------------- #22 CV review ----------------
async def test_cv_review_profile_and_file(make_client: Any) -> None:
    import docx

    ali = await _member(make_client)
    r = await ali.post(f"{API}/career/cv-review", json={})
    assert r.status_code == 200
    out = r.json()
    assert out["source"] == "profile" and out["profile_missing"]
    assert any(t["area"] == "Summary" and t["level"] == "fix" for t in out["tips"])

    d = docx.Document()
    for line in ["Ali Khan", "ali@test.pk 0300 1234567", "Summary", "Hard-working team player seeking a challenging role.",
                 "Education", "BS Software Engineering, University of Swat", "Experiance",
                 "Built 5 websites for local shops and improved load time by 40%.", "Skills", "HTML, CSS, JavaScript, React"]:
        d.add_paragraph(line)
    buf = io.BytesIO()
    d.save(buf)
    r = await ali.post(f"{API}/files", data={"kind": "cv"}, files={"file": ("cv.docx", buf.getvalue(),
                       "application/vnd.openxmlformats-officedocument.wordprocessingml.document")})
    assert r.status_code == 201, r.text
    out = (await ali.post(f"{API}/career/cv-review", json={"file_id": r.json()["id"]})).json()
    areas = {(t["area"], t["level"]) for t in out["tips"]}
    assert ("Spelling", "fix") in areas and ("Summary", "improve") in areas and ("Achievements", "good") in areas
    assert ("Length", "fix") in areas  # very short
    # Someone else's file cannot be read.
    bob = await _member(make_client, email="bob@test.pk")
    assert (await bob.post(f"{API}/career/cv-review", json={"file_id": r.json()["id"]})).status_code == 404


# ---------------- #23 interview experiences ----------------
async def test_interview_experiences(make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    company_id = (await company.get(f"{API}/users/me")).json()["id"]
    ali = await _member(make_client)
    story = {
        "company_name": "Swat Soft", "company_id": company_id, "role": "Junior React Developer", "city": "Mingora",
        "rounds": 2, "questions": "Explain useEffect. Build a todo list in 30 minutes.",
        "experience": "Friendly team, a short test then a call with the CTO.", "duration": "1 week",
        "difficulty": "medium", "result": "offer", "anonymous": True, "agree": True,
    }
    r = await ali.post(f"{API}/interviews", json=story)
    assert r.status_code == 201, r.text
    iid = r.json()["id"]
    assert r.json()["status"] == "pending" and r.json()["author"] is not None  # the author sees their own name
    assert (await make_client().get(f"{API}/interviews")).json() == []
    assert (await company.post(f"{API}/interviews", json=story)).status_code == 403
    queue = (await admin.get(f"{API}/admin/interviews")).json()
    assert [x["id"] for x in queue] == [iid] and queue[0]["author"]["full_name"] == "Ali Khan"
    assert (await admin.patch(f"{API}/admin/interviews/{iid}", json={"action": "publish"})).status_code == 200
    public = (await make_client().get(f"{API}/interviews", params={"company": company_id})).json()
    assert len(public) == 1 and public[0]["author"] is None and public[0]["anonymous"] is True
    assert (await make_client().get(f"{API}/interviews", params={"q": "react"})).json()[0]["id"] == iid


# ---------------- #24 internship certificates ----------------
async def test_internship_certificates(make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    ali = await _member(make_client)
    today = date.today()
    cert = {"intern_name": "Ali Khan", "intern_email": "ali@test.pk", "role": "Frontend intern",
            "start_date": str(today - timedelta(days=90)), "end_date": str(today - timedelta(days=1)),
            "signed_by": "Sara Khan, CEO"}
    r = await company.post(f"{API}/company/certificates", json=cert)
    assert r.status_code == 201, r.text
    code = r.json()[0]["code"]
    public = (await make_client().get(f"{API}/certificates/{code}")).json()
    assert public["kind"] == "internship" and public["name"] == "Ali Khan" and public["revoked"] is False
    mine = (await ali.get(f"{API}/career/internship-certificates")).json()
    assert [x["code"] for x in mine] == [code]
    # Not before the internship ends; members cannot issue.
    future = {**cert, "end_date": str(today + timedelta(days=10))}
    assert (await company.post(f"{API}/company/certificates", json=future)).status_code == 400
    assert (await ali.post(f"{API}/company/certificates", json=cert)).status_code == 403
    cid = r.json()[0]["id"]
    await company.post(f"{API}/company/certificates/{cid}/revoke")
    assert (await make_client().get(f"{API}/certificates/{code}")).json()["revoked"] is True


# ---------------- #25 / #26 ----------------
async def test_university_board_and_streak(make_client: Any) -> None:
    for i in range(3):
        await _member(make_client, email=f"s{i}@test.pk", institution="University of Swat")
    await _member(make_client, email="x@test.pk", institution="Tiny College")
    board = (await make_client().get(f"{API}/universities/leaderboard")).json()
    assert [r["university"] for r in board["rows"]] == ["University of Swat"]
    assert board["rows"][0]["members"] == 3

    s0 = make_client()
    await login(s0, "s0@test.pk", "Password123")
    st = (await s0.get(f"{API}/streak")).json()
    assert st["current"] == 0 and st["today_done"] is False and len(st["badges"]) == 4
    # Opening the site does not count; useful work (here: a CV review) does.
    await s0.post(f"{API}/career/cv-review", json={})
    st = (await s0.get(f"{API}/streak")).json()
    assert st["current"] == 1 and st["today_done"] is True and st["last_7"][-1] is True


# ---------------- #27 events map ----------------
async def test_events_map(make_client: Any) -> None:
    admin = await admin_client(make_client)
    start = datetime.now(UTC) + timedelta(days=5)
    base = {"kind": "meetup", "description": "Meet developers from your city and share what you build.",
            "starts_at": start.isoformat(), "ends_at": (start + timedelta(hours=3)).isoformat(), "status": "published"}
    r = await admin.post(f"{API}/admin/events", json={**base, "slug": "swat-meetup", "title": "Swat developers meetup",
                                                     "location": "Mingora", "city": "Mingora", "field": "web_mobile"})
    assert r.status_code in (200, 201), r.text
    r = await admin.post(f"{API}/admin/events", json={**base, "slug": "lahore-ai-day", "title": "Lahore AI day",
                                                     "location": "Lahore", "city": "Lahore", "field": "ai",
                                                     "organizer": "AI Lahore", "external_url": "https://example.org/ai-day"})
    assert r.status_code in (200, 201), r.text
    pins = (await make_client().get(f"{API}/events-map")).json()
    assert {p["city"] for p in pins} == {"Mingora", "Lahore"}
    assert [p["is_ours"] for p in pins if p["city"] == "Lahore"] == [False]
    assert [p["slug"] for p in (await make_client().get(f"{API}/events-map", params={"field": "ai"})).json()] == ["lahore-ai-day"]
