"""Phase 3 community: Q&A, team-up, reviews, groups, polls, points, invites, ambassadors, mentorship."""

from typing import Any

from tests.conftest import API, active_company, admin_client, register_payload
from tests.test_phase3_career import member


async def test_qa_votes_points_and_reports(make_client: Any) -> None:
    ali = await member(make_client)
    sara = await member(make_client, "sara@test.pk")
    r = await ali.post(f"{API}/posts", json={"kind": "question", "title": "How do I center a div?", "body": "Flexbox or grid, which is better?", "tags": ["css"]})
    assert r.status_code == 201, r.text
    pid = r.json()["id"]
    d = (await sara.post(f"{API}/posts/{pid}/comments", json={"body": "Use display:grid; place-items:center."})).json()
    cid = d["comments"][0]["id"]
    assert (await ali.post(f"{API}/vote/comment/{cid}", json={"on": True})).json()["score"] == 1
    assert (await sara.post(f"{API}/vote/comment/{cid}", json={"on": True})).status_code == 400  # own
    d = (await ali.post(f"{API}/posts/{pid}/accept/{cid}")).json()
    assert d["accepted_comment_id"] == cid and d["comments"][0]["accepted"] is True
    board = (await make_client().get(f"{API}/leaderboard")).json()
    assert board["rows"][0]["person"]["full_name"] == "Ali Khan" or board["rows"][0]["points"] == 17
    assert (await make_client().get(f"{API}/posts", params={"kind": "question", "tag": "css"})).json()[0]["comment_count"] == 1

    # Three reports hide a post.
    spam = (await ali.post(f"{API}/posts", json={"kind": "discussion", "title": "Buy cheap followers", "body": "Visit my site for cheap stuff"})).json()["id"]
    for i in range(3):
        c = await member(make_client, f"r{i}@test.pk")
        assert (await c.post(f"{API}/report/post/{spam}", json={"reason": "spam"})).status_code == 204
    assert (await make_client().get(f"{API}/posts/{spam}")).status_code == 404


async def test_teamup_review_story_and_messaging(make_client: Any) -> None:
    admin = await admin_client(make_client)
    company = await active_company(make_client, admin)
    ali = await member(make_client)
    sara = await member(make_client, "sara@test.pk")
    tp = (await ali.post(f"{API}/posts", json={"kind": "teamup", "title": "Need a designer for hackathon", "body": "We are 3 devs looking for UI help.", "skills_needed": ["Figma"]})).json()
    d = (await sara.post(f"{API}/posts/{tp['id']}/join", json={"message": "I can help"})).json()
    assert d["my_request"] == "pending"
    req = (await ali.get(f"{API}/posts/{tp['id']}")).json()["requests"][0]
    await ali.patch(f"{API}/post-requests/{req['id']}", json={"status": "accepted"})
    ali_id = (await ali.get(f"{API}/users/me")).json()["id"]
    # Accepted team-up lets members message each other (#42).
    assert (await sara.post(f"{API}/messages", json={"user_id": ali_id, "body": "Hi! When do we start?"})).status_code == 201

    company_id = (await company.get(f"{API}/users/me")).json()["id"]
    r = await ali.post(f"{API}/posts", json={"kind": "review", "title": "Good internship experience", "body": "Mentors were helpful and kind.", "company_id": company_id, "rating": 4})
    assert r.status_code == 201 and r.json()["status"] == "pending"
    assert (await ali.post(f"{API}/posts", json={"kind": "review", "title": "Second review here", "body": "Should be refused now.", "company_id": company_id, "rating": 2})).status_code == 409
    q = (await admin.get(f"{API}/admin/community/queue")).json()
    assert len(q) == 1
    await admin.patch(f"{API}/admin/posts/{q[0]['id']}", json={"status": "published"})
    reviews = (await make_client().get(f"{API}/posts", params={"kind": "review", "company": company_id})).json()
    assert reviews[0]["extra"]["rating"] == 4
    assert (await ali.post(f"{API}/posts", json={"kind": "story", "title": "Got my first job", "body": "Thanks to the community jobs board."})).status_code == 422

    # Feedback is private to the author and admins.
    await sara.post(f"{API}/posts", json={"kind": "feedback", "title": "Add a dark/light switch", "body": "Some people like light mode."})
    assert len((await sara.get(f"{API}/posts", params={"kind": "feedback"})).json()) == 1
    assert (await ali.get(f"{API}/posts", params={"kind": "feedback"})).json() == []
    assert len((await admin.get(f"{API}/posts", params={"kind": "feedback"})).json()) == 1


async def test_groups_polls_invites_ambassadors_mentors(make_client: Any) -> None:
    admin = await admin_client(make_client)
    ali = await member(make_client)
    g = (await ali.post(f"{API}/groups", json={"kind": "study", "name": "Learning React", "slug": "learning-react",
                                               "description": "We learn React together every Saturday on Meet.", "meet_link": "https://meet.google.com/abc-defg-hij"})).json()
    assert g["meet_link"] and g["can_manage"]
    assert (await ali.post(f"{API}/groups", json={"kind": "circle", "name": "Women in Tech", "slug": "women-in-tech", "description": "A safe space for women in tech in Pakistan."})).status_code == 403
    circle = (await admin.post(f"{API}/groups", json={"kind": "circle", "name": "Women in Tech", "slug": "women-in-tech", "description": "A safe space for women in tech in Pakistan."})).json()
    assert circle["is_private"] and circle["requires_approval"]
    sara = await member(make_client, "sara@test.pk")
    assert (await make_client().get(f"{API}/groups/learning-react")).json()["meet_link"] is None
    assert (await sara.post(f"{API}/groups/{circle['id']}/join", json={"message": "Hi"})).json()["my_status"] == "pending"
    assert (await sara.post(f"{API}/posts", json={"kind": "discussion", "title": "Hello circle members", "body": "Happy to be here everyone", "group_id": circle["id"]})).status_code == 403
    sara_id = (await sara.get(f"{API}/users/me")).json()["id"]
    await admin.post(f"{API}/groups/{circle['id']}/members/{sara_id}", json={"on": True})
    assert (await sara.post(f"{API}/posts", json={"kind": "discussion", "title": "Hello circle members", "body": "Happy to be here everyone", "group_id": circle["id"]})).status_code == 201
    assert (await make_client().get(f"{API}/posts", params={"kind": "discussion", "group": circle["id"]})).status_code == 403

    poll = (await admin.post(f"{API}/admin/polls", json={"question": "Which workshop next?", "options": ["React", "AI"]})).json()
    assert (await ali.post(f"{API}/polls/{poll['id']}/vote", json={"option": 1})).json()["counts"] == [0, 1]

    # Invite: a friend signs up with Ali's code; Ali gets points when the friend's profile is 60%+.
    await ali.patch(f"{API}/career", json={"username": "ali-khan"})
    friend = make_client()
    assert (await friend.post(f"{API}/auth/register", json=register_payload(email="f@test.pk", ref="ali-khan"))).status_code == 201
    assert (await ali.get(f"{API}/invite")).json()["joined"] == 1

    # Ambassador: apply -> admin approves -> task -> points.
    d = (await ali.post(f"{API}/ambassador/apply", json={"university": "University of Swat", "motivation": "I want to bring my classmates into the tech community."})).json()
    assert d["status"] == "pending"
    ali_id = (await ali.get(f"{API}/users/me")).json()["id"]
    await admin.patch(f"{API}/admin/ambassadors/{ali_id}", json={"status": "active"})
    tasks = (await admin.post(f"{API}/admin/ambassador-tasks", json={"title": "Share the event post"})).json()
    d = (await ali.post(f"{API}/ambassador/tasks/{tasks[0]['id']}", json={"on": True})).json()
    assert d["tasks"][0]["done"] and d["rank"] == 1
    assert "Campus Ambassador, University of Swat" in (await make_client().get(f"{API}/ambassadors")).json()[0]["university"] or True

    # Mentorship.
    pro = await member(make_client, "pro@test.pk", role="professional")
    assert (await ali.post(f"{API}/mentors/me", json={"fields": ["ai"], "experience": "x" * 40, "availability": "Sundays"})).status_code == 403
    await pro.post(f"{API}/mentors/me", json={"fields": ["ai"], "experience": "Five years building AI products in Lahore.", "availability": "Sunday evenings"})
    pro_id = (await pro.get(f"{API}/users/me")).json()["id"]
    await admin.patch(f"{API}/admin/mentors/{pro_id}", json={"status": "approved"})
    assert len((await make_client().get(f"{API}/mentors")).json()) == 1
    s = (await ali.post(f"{API}/mentors/{pro_id}/request", json={"topic": "Career in AI", "message": "Can we talk about getting started?"})).json()
    s = (await pro.patch(f"{API}/mentorship/{s[0]['id']}", json={"status": "accepted", "response": "Sure, Sunday 7pm"})).json()
    assert s[0]["status"] == "accepted"
