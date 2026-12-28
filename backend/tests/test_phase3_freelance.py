"""Phase 3 freelance: client projects, proposals, gigs, orders, reviews, availability, invoices, messaging link."""

from typing import Any

from tests.conftest import API, admin_client
from tests.test_phase3_career import member

PROJECT = {
    "title": "Landing page for my shop",
    "description": "I need a simple one-page website for my perfume shop with WhatsApp button.",
    "field": "web_development",
    "skills": ["React", "Tailwind"],
    "budget_min": 10000,
    "budget_max": 20000,
}


async def test_project_proposal_review_flow(make_client: Any) -> None:
    admin = await admin_client(make_client)
    client = await member(make_client, "boss@biz.pk", role="client")
    ali = await member(make_client)
    assert (
        await ali.post(f"{API}/projects", json=PROJECT)
    ).status_code == 403  # members don't post projects
    p = (await client.post(f"{API}/projects", json=PROJECT)).json()
    assert p["status"] == "pending"
    assert (await make_client().get(f"{API}/projects/{p['id']}")).status_code == 404
    assert (
        await ali.post(
            f"{API}/projects/{p['id']}/proposals",
            json={
                "price": 15000,
                "days": 7,
                "message": "I have built many landing pages before.",
            },
        )
    ).status_code == 400
    assert (
        await admin.post(
            f"{API}/admin/projects/{p['id']}/review", json={"approve": False}
        )
    ).status_code == 400
    assert (
        await admin.post(
            f"{API}/admin/projects/{p['id']}/review", json={"approve": True}
        )
    ).json()["status"] == "open"
    assert len((await make_client().get(f"{API}/projects")).json()) == 1

    # messaging is not open yet between the member and the client
    me_id = (await ali.get(f"{API}/auth/me")).json()["id"]
    client_id = (await client.get(f"{API}/auth/me")).json()["id"]

    prop = (
        await ali.post(
            f"{API}/projects/{p['id']}/proposals",
            json={
                "price": 15000,
                "days": 7,
                "message": "I have built many landing pages before.",
            },
        )
    ).json()
    assert prop["status"] == "sent"
    assert (
        await ali.post(
            f"{API}/projects/{p['id']}/proposals",
            json={
                "price": 1,
                "days": 1,
                "message": "A second proposal for the same work.",
            },
        )
    ).status_code == 409
    sara = await member(make_client, "sara@test.pk", role="freelancer")
    other = (
        await sara.post(
            f"{API}/projects/{p['id']}/proposals",
            json={
                "price": 18000,
                "days": 5,
                "message": "Fast delivery with a nice design.",
            },
        )
    ).json()
    assert (await ali.get(f"{API}/projects/{p['id']}/proposals")).status_code == 403
    assert len((await client.get(f"{API}/projects/{p['id']}/proposals")).json()) == 2

    # now that a proposal exists, the member can start a chat with the client
    from app.core.database import SessionLocal
    from app.services.freelance_service import freelance_connected
    import uuid

    async with SessionLocal() as s:
        assert await freelance_connected(s, uuid.UUID(me_id), uuid.UUID(client_id))

    assert (
        await client.post(
            f"{API}/proposals/{prop['id']}/decision", json={"action": "accept"}
        )
    ).json()["status"] == "accepted"
    proj = (await client.get(f"{API}/projects/{p['id']}")).json()
    assert proj["status"] == "in_progress" and proj["hired"]["full_name"] == "Ali Khan"
    mine = (await sara.get(f"{API}/proposals/mine")).json()
    assert mine[0]["id"] == other["id"] and mine[0]["status"] == "declined"

    assert (
        await ali.post(
            f"{API}/freelance/reviews", json={"project_id": p["id"], "rating": 5}
        )
    ).status_code == 400  # not done yet
    assert (
        await client.post(
            f"{API}/projects/{p['id']}/status", json={"action": "complete"}
        )
    ).json()["status"] == "completed"
    r = await client.post(
        f"{API}/freelance/reviews",
        json={"project_id": p["id"], "rating": 5, "text": "Great work, on time."},
    )
    assert r.status_code == 201, r.text
    assert (
        await client.post(
            f"{API}/freelance/reviews", json={"project_id": p["id"], "rating": 4}
        )
    ).status_code == 409
    assert (
        await sara.post(
            f"{API}/freelance/reviews", json={"project_id": p["id"], "rating": 1}
        )
    ).status_code == 403
    prof = (await make_client().get(f"{API}/freelance/profile/{me_id}")).json()
    assert prof["rating"] == 5.0 and prof["reviews"] == 1 and prof["projects_done"] == 1
    assert (await ali.get(f"{API}/leaderboard")).json()["my_points"] == 10


async def test_gigs_orders_availability_invoice(make_client: Any) -> None:
    admin = await admin_client(make_client)
    sara = await member(make_client, "sara@test.pk", role="freelancer")
    gig = {
        "title": "Logo design for your brand",
        "description": "Three logo ideas, two rounds of changes, all files included.",
        "field": "ui_ux",
        "tags": ["logo"],
        "price": 5000,
        "delivery_days": 3,
        "includes": ["3 ideas", "PNG and SVG"],
    }
    g = (await sara.post(f"{API}/gigs", json=gig)).json()
    assert g["is_owner"] and g["price"] == 5000
    assert (
        len((await make_client().get(f"{API}/gigs", params={"q": "logo"})).json()) == 1
    )
    assert (
        await make_client().get(f"{API}/gigs", params={"max_price": 1000})
    ).json() == []

    buyer = await member(make_client, "shop@biz.pk", role="client")
    assert (
        await sara.post(
            f"{API}/gigs/{g['id']}/order", json={"message": "Please make my logo"}
        )
    ).status_code == 400
    o = (
        await buyer.post(
            f"{API}/gigs/{g['id']}/order",
            json={"message": "Logo for my perfume shop please."},
        )
    ).json()
    assert o["status"] == "requested" and o["i_am"] == "client"
    assert (
        await buyer.post(
            f"{API}/gigs/{g['id']}/order",
            json={"message": "Another request again please."},
        )
    ).status_code == 409
    assert (
        await buyer.post(f"{API}/gig-orders/{o['id']}", json={"action": "complete"})
    ).status_code == 400
    assert (
        await sara.post(f"{API}/gig-orders/{o['id']}", json={"action": "accept"})
    ).json()["status"] == "accepted"
    assert (
        await buyer.post(f"{API}/gig-orders/{o['id']}", json={"action": "complete"})
    ).json()["status"] == "completed"
    assert (
        await sara.post(
            f"{API}/freelance/reviews",
            json={"order_id": o["id"], "rating": 4, "text": "Clear brief."},
        )
    ).status_code == 201
    assert (
        await buyer.post(
            f"{API}/freelance/reviews", json={"order_id": o["id"], "rating": 5}
        )
    ).status_code == 201
    assert (await make_client().get(f"{API}/gigs/{g['id']}")).json()["rating"] == 5.0

    # moderators can hide a gig
    assert (
        await admin.post(f"{API}/admin/gigs/{g['id']}/hide", json={"hide": True})
    ).json()["status"] == "hidden"
    assert (await make_client().get(f"{API}/gigs/{g['id']}")).status_code == 404

    a = await sara.put(
        f"{API}/freelance/availability",
        json={
            "status": "limited",
            "hours_per_week": 15,
            "busy": [
                {"start": "2099-01-10", "end": "2099-01-20", "note": "exams"},
                {"start": "2000-01-01", "end": "2000-01-02"},
            ],
        },
    )
    assert a.status_code == 200, a.text
    assert len(a.json()["busy"]) == 1  # past dates drop off
    assert (
        await buyer.put(f"{API}/freelance/availability", json={"status": "busy"})
    ).status_code == 403

    inv = {
        "client_name": "Perfume Shop",
        "items": [
            {"description": "Logo", "qty": 1, "rate": 5000},
            {"description": "Business card", "qty": 2, "rate": 1000},
        ],
        "discount": 1000,
        "tax_percent": 10,
        "issue_date": "2026-12-09",
    }
    i = (await sara.post(f"{API}/invoices", json=inv)).json()
    assert (
        i["number"] == "INV-2026-0001"
        and i["subtotal"] == 7000
        and i["tax"] == 600
        and i["total"] == 6600
    )
    assert (
        await sara.post(f"{API}/invoices", json={**inv, "number": "INV-2026-0001"})
    ).status_code == 409
    assert (await buyer.get(f"{API}/invoices/{i['id']}")).status_code == 404
    assert (await sara.delete(f"{API}/invoices/{i['id']}")).status_code == 204
    data = (await sara.get(f"{API}/users/me/export")).json()
    assert "freelance" in data and data["freelance"]["gigs"][0]["title"] == gig["title"]
