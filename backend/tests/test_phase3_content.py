"""Phase 3 content: blog/resources/partners/FAQ, roadmaps with progress, site texts and maintenance mode."""

from typing import Any

from app.services import content_service
from tests.conftest import API, admin_client
from tests.test_phase3_career import member


async def test_content_roadmaps_and_maintenance(make_client: Any) -> None:
    admin = await admin_client(make_client)
    r = await admin.post(f"{API}/admin/content", json={"kind": "blog", "slug": "react-roadmap-2027", "title": "How to learn React in 2027",
                                                        "summary": "A simple path.", "body": "## Start\nLearn **JavaScript** first.", "status": "draft"})
    assert r.status_code == 201, r.text
    bid = r.json()["id"]
    anon = make_client()
    assert (await anon.get(f"{API}/content", params={"kind": "blog"})).json() == []
    await admin.put(f"{API}/admin/content/{bid}", json={**r.json(), "status": "published"})
    item = (await anon.get(f"{API}/content/blog/react-roadmap-2027")).json()
    assert item["published_at"] and item["author_name"]

    rm = (await admin.post(f"{API}/admin/roadmaps", json={"slug": "frontend", "title": "Frontend developer", "description": "From zero to your first job.",
                                                           "status": "published", "steps": [{"title": "HTML & CSS"}, {"title": "JavaScript"}, {"title": "React"}]})).json()
    ali = await member(make_client)
    p = (await ali.put(f"{API}/roadmaps/{rm['id']}/progress", json={"done": [0, 1, 7]})).json()
    assert p["done"] == [0, 1] and p["learners"] == 1
    assert len((await ali.get(f"{API}/roadmaps/mine")).json()) == 1

    await admin.put(f"{API}/admin/site/home", json={"value": {"title": "Pakistan's Tech Family"}})
    assert (await anon.get(f"{API}/site")).json()["home"]["title"] == "Pakistan's Tech Family"

    await admin.put(f"{API}/admin/site/maintenance", json={"value": {"on": True, "message": "Back at 5 pm"}})
    content_service._cache["at"] = 0.0
    r = await ali.get(f"{API}/opportunities")
    assert r.status_code == 503 and "5 pm" in r.json()["detail"]
    assert (await admin.get(f"{API}/opportunities")).status_code == 200
    assert (await anon.get(f"{API}/site")).status_code == 200
    await admin.put(f"{API}/admin/site/maintenance", json={"value": {"on": False}})
    content_service._cache["at"] = 0.0
    assert (await ali.get(f"{API}/opportunities")).status_code == 200
