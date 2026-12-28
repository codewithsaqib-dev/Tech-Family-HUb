"""Phase 3: career profile (#35 and friends), files, notifications (#34) and messaging (#42)."""

import io
from typing import Any

from PIL import Image

from tests.conftest import API, active_company, admin_client, register_payload


def png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (40, 40), (30, 80, 200)).save(buf, "PNG")
    return buf.getvalue()


BASICS = {
    "headline": "Frontend developer",
    "bio": "I build websites with React.",
    "date_of_birth": "2004-05-10",
    "gender": "male",
    "phone": "0300 1234567",
    "country": "Pakistan",
    "province": "KP",
    "district": "Swat",
    "city": "Mingora",
    "address": "Main Bazar",
    "employment_status": "student",
}


async def member(make_client: Any, email: str = "ali@test.pk", role: str = "student") -> Any:
    c = make_client()
    r = await c.post(f"{API}/auth/register", json=register_payload(email=email, role=role))
    assert r.status_code == 201, r.text
    return c


async def test_career_profile_full_flow(make_client: Any) -> None:
    c = await member(make_client)
    r = await c.get(f"{API}/career")
    assert r.status_code == 200, r.text
    assert r.json()["completeness"]["percent"] < 50

    r = await c.put(f"{API}/career/basics", json=BASICS)
    assert r.status_code == 200, r.text
    young = {**BASICS, "date_of_birth": "2015-01-01"}
    assert (await c.put(f"{API}/career/basics", json=young)).status_code == 422

    # Photo upload: stored as WebP, public.
    r = await c.post(f"{API}/files", data={"kind": "avatar"}, files={"file": ("me.png", png_bytes(), "image/png")})
    assert r.status_code == 201, r.text
    avatar = r.json()
    assert avatar["content_type"] == "image/webp" and avatar["is_public"]
    # A text file pretending to be a PDF is refused.
    r = await c.post(f"{API}/files", data={"kind": "cv"}, files={"file": ("cv.pdf", b"hello", "application/pdf")})
    assert r.status_code == 400

    edu = {
        "level": "bachelors", "education_type": "higher", "degree": "BS Software Engineering",
        "institute": "University of Swat", "country": "Pakistan", "city": "Mingora",
        "start_date": "2025-09-01", "status": "in_progress",
    }
    r = await c.post(f"{API}/career/entries/education", json={"data": edu})
    assert r.status_code == 201, r.text
    bad = {**edu, "status": "completed"}
    assert (await c.post(f"{API}/career/entries/education", json={"data": bad})).status_code == 400

    r = await c.patch(
        f"{API}/career",
        json={
            "username": "ali-khan",
            "avatar_id": avatar["id"],
            "skills": [{"name": "React", "level": "intermediate"}, {"name": "CSS"}, {"name": "react"}, {"name": "Python"}],
            "languages": [{"name": "Urdu", "level": "native"}],
            "work_status": "open_to_work",
            "is_public": True,
            "show_in_directory": True,
        },
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert [s["name"] for s in body["skills"]] == ["React", "CSS", "Python"]
    assert body["completeness"]["percent"] >= 80

    # Directory + public profile, without private details.
    other = make_client()
    r = await other.get(f"{API}/people", params={"skill": "react", "city": "mingora"})
    assert r.status_code == 200 and [p["username"] for p in r.json()["items"]] == ["ali-khan"]
    r = await other.get(f"{API}/people/ali-khan")
    assert r.status_code == 200, r.text
    pub = r.json()
    assert "phone" not in pub and "date_of_birth" not in pub and pub["entries"][0]["file_id"] is None
    assert (await other.get(f"{API}/people/universities")).json()[0]["members"] == 1

    # Endorse + recommend from another member; the owner sees a view and approves the recommendation.
    sara = await member(make_client, "sara@test.pk", "professional")
    r = await sara.post(f"{API}/people/ali-khan/endorse", params={"skill": "react"})
    assert r.status_code == 200 and r.json() == {"React": 1}
    r = await sara.post(
        f"{API}/people/ali-khan/recommendations",
        json={"relation": "Classmate", "body": "Ali is a careful developer and a great teammate."},
    )
    assert r.status_code == 201
    mine = (await c.get(f"{API}/career")).json()
    assert mine["views_7d"] >= 1 and mine["endorsements"] == {"React": 1}
    recs = (await c.get(f"{API}/career/recommendations")).json()
    assert recs[0]["status"] == "pending"
    await c.patch(f"{API}/career/recommendations/{recs[0]['id']}", json={"status": "approved"})
    assert len((await other.get(f"{API}/people/ali-khan")).json()["recommendations"]) == 1
    notes = (await c.get(f"{API}/notifications")).json()
    assert notes["unread"] == 1 and "recommendation" in notes["items"][0]["title"]

    # Word resume and data export.
    r = await c.get(f"{API}/career/resume.docx")
    assert r.status_code == 200 and r.content[:2] == b"PK"
    r = await c.get(f"{API}/users/me/export")
    assert r.status_code == 200 and r.json()["profile"]["username"] == "ali-khan"

    # Private profile disappears from the public.
    await c.patch(f"{API}/career", json={"is_public": False, "show_in_directory": False})
    assert (await other.get(f"{API}/people/ali-khan")).status_code == 404


async def test_private_files_and_companies_have_no_career(make_client: Any) -> None:
    c = await member(make_client)
    r = await c.post(f"{API}/files", data={"kind": "certificate"}, files={"file": ("c.png", png_bytes(), "image/png")})
    file_id = r.json()["id"]
    assert (await c.get(f"{API}/files/{file_id}")).status_code == 200
    stranger = await member(make_client, "x@test.pk")
    assert (await stranger.get(f"{API}/files/{file_id}")).status_code == 404
    assert (await make_client().get(f"{API}/files/{file_id}")).status_code == 404

    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    assert (await company.get(f"{API}/career")).status_code == 403


async def test_messaging_rules(make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    ali = await member(make_client)
    ali_id = (await ali.get(f"{API}/users/me")).json()["id"]
    company_id = (await company.get(f"{API}/users/me")).json()["id"]

    # Members can't start; companies can.
    r = await ali.post(f"{API}/messages", json={"user_id": company_id, "body": "Hi"})
    assert r.status_code == 403
    r = await company.post(f"{API}/messages", json={"user_id": ali_id, "body": "Hello Ali, are you free for an interview?"})
    assert r.status_code == 201, r.text
    conv_id = r.json()["id"]

    counts = (await ali.get(f"{API}/notifications/counts")).json()
    assert counts == {"notifications": 1, "messages": 1}
    inbox = (await ali.get(f"{API}/messages")).json()
    assert inbox[0]["unread"] is True and inbox[0]["other"]["full_name"] == "Ali Khan"
    r = await ali.post(f"{API}/messages/{conv_id}", json={"body": "Yes, tomorrow works."})
    assert r.status_code == 200 and len(r.json()["messages"]) == 2
    assert (await ali.get(f"{API}/notifications/counts")).json()["messages"] == 0

    # Block stops both sides; report reaches admins.
    await ali.post(f"{API}/messages/{conv_id}/block")
    assert (await company.post(f"{API}/messages/{conv_id}", json={"body": "?"})).status_code == 403
    r = await ali.post(f"{API}/messages/{conv_id}/report", json={"reason": "spam"})
    assert r.status_code == 204
    reports = (await admin.get(f"{API}/admin/conversation-reports")).json()
    assert len(reports) == 1 and len(reports[0]["messages"]) == 2


async def test_admin_verify_and_spotlight(make_client: Any) -> None:
    admin = await admin_client(make_client)
    c = await member(make_client)
    uid = (await c.get(f"{API}/users/me")).json()["id"]
    await c.patch(f"{API}/career", json={"username": "ali-k", "is_public": True})
    assert (await admin.patch(f"{API}/admin/members/{uid}/verified", json={"value": True})).status_code == 204
    assert (await admin.patch(f"{API}/admin/members/{uid}/spotlight", json={"value": True, "note": "Built 3 projects"})).status_code == 204
    spot = (await make_client().get(f"{API}/people/spotlight")).json()
    assert spot[0]["person"]["verified"] is True and spot[0]["note"] == "Built 3 projects"
