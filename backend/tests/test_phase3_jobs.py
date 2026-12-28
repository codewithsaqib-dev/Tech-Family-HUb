"""Phase 3: company profile (#40), public company pages (#32), recruiters (#101), follows (#74),
watch list (#131), job extras (#37 #66 #67 #69 #70 #73), applications (#65 #102 #103) and saved searches (#68)."""

from typing import Any

import pytest

from app.core.config import settings
from tests.conftest import API, active_company, admin_client, opportunity_payload, register_payload
from tests.test_phase3_career import member, png_bytes


async def upload(c: Any, kind: str) -> str:
    r = await c.post(f"{API}/files", data={"kind": kind}, files={"file": ("x.png", png_bytes(), "image/png")})
    assert r.status_code == 201, r.text
    return r.json()["id"]


async def full_profile(c: Any) -> dict[str, Any]:
    return {
        "slug": "swat-soft",
        "company_name": "Swat Soft",
        "logo_id": await upload(c, "logo"),
        "about": "We are a software house in Swat that builds websites and mobile apps.",
        "founded_year": 2019,
        "fields": ["web_mobile"],
        "services": ["Websites", "Mobile apps"],
        "team_size": "11-50",
        "country": "Pakistan",
        "province": "KP",
        "city": "Mingora",
        "address": "Main Bazar, Mingora",
        "work_mode": "hybrid",
        "website": "https://swatsoft.pk",
        "official_email": "info@swatsoft.pk",
        "office_phone": "0946 123456",
        "linkedin_page": "https://linkedin.com/company/swatsoft",
        "registration_type": "ntn",
        "registration_number": "1234567-8",
        "registration_doc_id": await upload(c, "registration_doc"),
        "contact": {
            "name": "Ali Khan", "designation": "CEO", "email": "ali@swatsoft.pk", "phone": "03001234567",
            "whatsapp": "03001234567", "profile_url": "https://linkedin.com/in/alikhan",
        },
        "authorization_letter_id": await upload(c, "authorization_letter"),
        "office_photo_ids": [await upload(c, "office_photo"), await upload(c, "office_photo")],
        "show_office_photos": True,
        "maps_url": "https://maps.google.com/?q=34.77,72.36",
        "socials": {"facebook": "https://facebook.com/swatsoft"},
        "hiring_roles": ["React developer"],
        "offers_internships": True,
    }


async def test_company_profile_verification_flow(make_client: Any, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "COMPANY_VERIFICATION_STRICT", True)
    admin = await admin_client(make_client)
    c = make_client()
    r = await c.post(f"{API}/auth/register", json=register_payload(email="hr@swatsoft.pk", role="company"))
    company_id = r.json()["user"]["id"]

    mine = (await c.get(f"{API}/company/profile")).json()
    assert mine["is_complete"] is False and "Logo" in mine["missing"]
    assert (await c.post(f"{API}/company/profile/submit")).status_code == 400
    # Cannot be verified before the form is sent.
    assert (await admin.patch(f"{API}/admin/users/{company_id}/verify", json={"approve": True})).status_code == 400

    payload = await full_profile(c)
    bad = {**payload, "contact": {**payload["contact"], "email": "ali@gmail.com"}}
    r = await c.patch(f"{API}/company/profile", json=bad)
    assert "Contact Person email on the company's own domain" in r.json()["missing"]
    r = await c.patch(f"{API}/company/profile", json=payload)
    assert r.status_code == 200 and r.json()["is_complete"] is True, r.text

    # Watch list match is shown to the admins.
    await admin.post(f"{API}/admin/watchlist", json={"kind": "phone", "value": "+92 300 1234567", "note": "fake jobs 2025"})
    r = await c.post(f"{API}/company/profile/submit")
    assert r.status_code == 200
    detail = (await admin.get(f"{API}/admin/companies/{company_id}/profile")).json()
    assert detail["verification"]["watchlist_hits"] and detail["contact"]["designation"] == "CEO"

    # Checklist must be done (call genuine) before approval.
    assert (await admin.patch(f"{API}/admin/users/{company_id}/verify", json={"approve": True})).status_code == 400
    r = await admin.patch(
        f"{API}/admin/companies/{company_id}/verification",
        json={"registration_checked": True, "documents_reviewed": True, "letter_reviewed": True,
              "photos_reviewed": True, "call_done": True, "call_outcome": "genuine", "call_notes": "Spoke to CEO"},
    )
    assert r.json()["checklist_complete"] is True
    assert (await admin.patch(f"{API}/admin/users/{company_id}/verify", json={"approve": True})).status_code == 200

    page = (await make_client().get(f"{API}/companies/swat-soft")).json()
    assert page["company_name"] == "Swat Soft" and len(page["office_photo_ids"]) == 2
    assert "contact" not in page and "registration_number" not in page
    assert [x["slug"] for x in (await make_client().get(f"{API}/companies")).json()] == ["swat-soft"]


async def test_recruiters_jobs_and_applications(make_client: Any) -> None:
    admin = await admin_client(make_client)
    owner = await active_company(make_client, admin)
    everything = [a["key"] for area in (await owner.get(f"{API}/company/permission-catalog")).json() for a in area["actions"]]
    r = await owner.post(f"{API}/company/recruiters", json={
        "full_name": "Sara HR", "email": "sara@company.pk", "password": "Recruit123!", "role_name": "Recruiter",
        "role_permissions": everything})
    assert r.status_code == 201, r.text
    assert r.json()[0]["role_title"] == "Recruiter"
    rec = make_client()
    assert (await rec.post(f"{API}/auth/login", json={"email": "sara@company.pk", "password": "Recruit123!"})).status_code == 200

    # Fix List 2 #17: a Computer Operator may only see the company profile; the owner alone manages the team.
    r = await owner.post(f"{API}/company/recruiters", json={
        "full_name": "Bilal Op", "email": "bilal@company.pk", "password": "Operator123!", "role_name": "Computer Operator",
        "role_permissions": ["profile.view"]})
    assert [m["role_title"] for m in r.json()] == ["Recruiter", "Computer Operator"]
    op = make_client()
    assert (await op.post(f"{API}/auth/login", json={"email": "bilal@company.pk", "password": "Operator123!"})).status_code == 200
    assert (await op.get(f"{API}/company/profile")).status_code == 200
    assert (await op.patch(f"{API}/company/profile", json={"about": "We build things"})).status_code == 403
    assert (await op.post(f"{API}/opportunities", json=opportunity_payload())).status_code == 403
    assert (await op.get(f"{API}/opportunities/mine")).status_code == 403
    assert (await op.get(f"{API}/company/shortlist")).status_code == 403
    assert (await op.get(f"{API}/messages")).status_code == 403
    assert (await op.get(f"{API}/company/recruiters")).status_code == 403
    assert (await op.get(f"{API}/company/roles")).status_code == 403
    # The owner gives him an extra permission (edit the profile) on top of his role.
    bilal_id = r.json()[1]["id"]
    r = await owner.patch(f"{API}/company/recruiters/{bilal_id}", json={"role_name": "Computer Operator", "permissions": ["profile.edit"]})
    assert r.json()[1]["permissions"] == ["profile.edit", "profile.view"]
    assert (await op.patch(f"{API}/company/profile", json={"about": "We build things"})).status_code == 200
    roles = (await owner.get(f"{API}/company/roles")).json()
    assert sorted((x["name"], x["members"]) for x in roles) == [("Computer Operator", 1), ("Recruiter", 1)]

    job = opportunity_payload(location="Peshawar, KP", is_remote=False, work_mode="onsite", salary_min=50000, salary_max=70000, type="internship", field="ai")
    r = await rec.post(f"{API}/opportunities", json=job)
    assert r.status_code == 201, r.text
    opp_id = r.json()["id"]
    assert r.json()["salary_min"] == 50000
    # Owner sees the recruiter's post; a duplicate needs confirmation.
    assert [o["id"] for o in (await owner.get(f"{API}/opportunities/mine")).json()["items"]] == [opp_id]
    assert (await owner.post(f"{API}/opportunities", json=job)).status_code == 409
    assert (await owner.post(f"{API}/opportunities", json={**job, "confirm_duplicate": True})).status_code == 201
    assert (await owner.post(f"{API}/opportunities", json=opportunity_payload(salary_min=9, salary_max=1))).status_code == 422

    # Member follows the company and saves a search before approval.
    ali = await member(make_client)
    owner_id = (await owner.get(f"{API}/users/me")).json()["id"]
    assert (await ali.post(f"{API}/follow/{owner_id}")).json()["following"] is True
    await ali.post(f"{API}/saved-searches", json={"name": "Internships in Peshawar", "query": {"type": "internship", "city": "peshawar"}})
    r = await admin.patch(f"{API}/admin/opportunities/{opp_id}", json={"action": "approve"})
    assert r.status_code == 200, r.text
    titles = [n["title"] for n in (await ali.get(f"{API}/notifications")).json()["items"]]
    assert any("posted" in t for t in titles) and any("New match" in t for t in titles)

    # Job extras.
    assert (await admin.patch(f"{API}/admin/opportunities/{opp_id}/pin", json={"value": True})).status_code == 204
    assert [o["id"] for o in (await ali.get(f"{API}/opportunities/featured")).json()] == [opp_id]
    assert (await ali.get(f"{API}/opportunities/cities")).json() == [{"city": "Peshawar", "jobs": 1}]
    assert (await ali.get(f"{API}/opportunities", params={"city": "peshawar", "work_mode": "onsite"})).json()["items"]
    assert len((await ali.get(f"{API}/opportunities/for-me")).json()) == 1
    assert "Never pay" in (await admin.get(f"{API}/admin/opportunities/{opp_id}/share-text")).json()["text"]

    # Apply with CV; the company sees the applicant and can open the CV.
    r = await ali.post(f"{API}/files", data={"kind": "cv"}, files={"file": ("cv.pdf", b"%PDF-1.4 test", "application/pdf")})
    cv_id = r.json()["id"]
    await ali.patch(f"{API}/career", json={"cv_id": cv_id})
    assert (await rec.get(f"{API}/files/{cv_id}")).status_code == 404
    r = await ali.post(f"{API}/opportunities/{opp_id}/apply", json={"message": "I am interested."})
    assert r.status_code == 200 and r.json()["status"] == "applied", r.text
    assert (await ali.get(f"{API}/opportunities/{opp_id}")).json()["has_applied"] is True
    apps = (await rec.get(f"{API}/opportunities/mine/{opp_id}/applicants")).json()
    assert apps[0]["cv_id"] == cv_id and apps[0]["message"] == "I am interested."
    assert (await rec.get(f"{API}/files/{cv_id}")).status_code == 200

    # Interview invite -> applicant notified + message in the inbox.
    r = await rec.patch(
        f"{API}/applicants/{apps[0]['id']}",
        json={"status": "interview", "interview": {"at": "2030-01-10T10:00:00+05:00", "mode": "office", "place_or_link": "Swat Soft office"}},
    )
    assert r.status_code == 200 and r.json()[0]["status"] == "interview", r.text
    mine = (await ali.get(f"{API}/applications")).json()
    assert mine[0]["status"] == "interview" and mine[0]["interview"]["mode"] == "office"
    assert len((await ali.get(f"{API}/messages")).json()) == 1

    # Shortlist + private notes.
    ali_id = (await ali.get(f"{API}/users/me")).json()["id"]
    assert len((await owner.post(f"{API}/company/shortlist/{ali_id}")).json()) == 1
    assert len((await rec.post(f"{API}/company/notes/{ali_id}", json={"body": "Strong React basics"})).json()) == 1
    assert (await owner.get(f"{API}/company/notes/{ali_id}")).json()[0]["author_name"] == "Sara HR"

    # Withdraw.
    assert (await ali.post(f"{API}/applications/{mine[0]['id']}/withdraw")).json()[0]["status"] == "withdrawn"
    assert (await rec.get(f"{API}/opportunities/mine/{opp_id}/applicants")).json() == []


async def test_companies_cannot_apply(make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    opp = (await company.post(f"{API}/opportunities", json=opportunity_payload())).json()
    await admin.patch(f"{API}/admin/opportunities/{opp['id']}", json={"action": "approve"})
    assert (await company.post(f"{API}/opportunities/{opp['id']}/apply", json={})).status_code == 403
