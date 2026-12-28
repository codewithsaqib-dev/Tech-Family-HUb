"""What happens after an admin decides on a post: tell the company, its followers (#74),
members with matching saved searches (#68), and post to Facebook (#124)."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.tasks import spawn
from app.models import Follow, Opportunity, SavedSearch
from app.services import facebook
from app.services.notify import add_notification

TYPE_LABEL = {
    "job": "Job", "internship": "Internship", "freelance": "Freelance", "collaboration": "Collaboration",
    "scholarship": "Scholarship", "competition": "Competition", "fellowship": "Fellowship",
    "open_source": "Open source", "hiring_drive": "Campus hiring drive",
}


def matches(o: Opportunity, q: dict[str, object]) -> bool:
    if q.get("type") and q["type"] != o.type.value:
        return False
    if q.get("field") and q["field"] != o.field.value:
        return False
    if q.get("work_mode") and q["work_mode"] != o.work_mode:
        return False
    if q.get("abroad") is True and not o.is_abroad:
        return False
    if q.get("city") and str(q["city"]).lower() not in o.location.lower():
        return False
    text = f"{o.title} {o.company_name} {o.description}".lower()
    words = str(q.get("q") or "").lower().split()
    return all(w in text for w in words)


def share_text(o: Opportunity) -> str:
    """#123 ready-made post for the WhatsApp Channel / Facebook."""
    salary = ""
    if o.salary_min or o.salary_max:
        lo = f"{o.salary_min:,}" if o.salary_min else ""
        hi = f"{o.salary_max:,}" if o.salary_max else ""
        salary = f"\n💰 {o.salary_currency} {lo}{' - ' if lo and hi else ''}{hi} / month"
    elif o.salary_negotiable:
        salary = "\n💰 Salary: negotiable"
    deadline = f"\n📅 Last date: {o.deadline:%d %b %Y}" if o.deadline else ""
    mode = {"onsite": "On-site", "remote": "Remote", "hybrid": "Hybrid"}.get(o.work_mode, o.work_mode)
    return (
        f"✅ Verified {TYPE_LABEL.get(o.type.value, o.type.value)}: {o.title}\n"
        f"🏢 {o.company_name}\n📍 {o.location} ({mode}){salary}{deadline}\n\n"
        f"Apply: {settings.API_PUBLIC_URL.rstrip('/')}/opportunities/{o.id}\n"
        "Never pay to apply. Report anything suspicious on the website."
    )


async def on_decided(session: AsyncSession, o: Opportunity, approved: bool) -> None:
    """Adds notifications to the session (the caller commits) and starts the Facebook post."""
    link = f"/opportunities/{o.id}"
    if approved:
        add_notification(session, o.posted_by, "opportunity_approved", f'"{o.title}" is approved and live', None, link)
        if o.company_id and o.company_id != o.posted_by:
            add_notification(session, o.company_id, "opportunity_approved", f'"{o.title}" is approved and live', None, link)
        if o.company_id:
            followers = (await session.execute(select(Follow.follower_id).where(Follow.target_id == o.company_id))).scalars().all()
            for fid in followers:
                add_notification(session, fid, "followed_company_job", f"{o.company_name} posted: {o.title}", None, link)
        notified: set[uuid.UUID] = set()
        searches = (await session.execute(select(SavedSearch).where(SavedSearch.notify.is_(True)).limit(5000))).scalars().all()
        for s in searches:
            if s.user_id not in notified and matches(o, s.query):
                notified.add(s.user_id)
                add_notification(session, s.user_id, "saved_search", f'New match for "{s.name}": {o.title}', o.company_name, link)
        if facebook.enabled():
            spawn(facebook.post_to_page(share_text(o), f"{settings.API_PUBLIC_URL.rstrip('/')}{link}"), "facebook_post")
    else:
        add_notification(
            session, o.posted_by, "opportunity_rejected", f'"{o.title}" was not approved',
            o.reject_reason, "/dashboard/company",
        )


async def followers_count(session: AsyncSession, target_id: uuid.UUID) -> int:
    return int((await session.execute(select(func.count()).where(Follow.target_id == target_id))).scalar_one())
