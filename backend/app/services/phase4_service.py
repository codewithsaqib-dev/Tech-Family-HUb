"""Fix List 2 new features (10 Dec 2026).

#21 job scam checker   - word and pattern checks (the #63 list and more); advice, not a guarantee. No running cost.
#22 CV review          - rules (free): the site-built CV or an uploaded PDF / Word file. Same checklist as the
                         profile strength bar (#23), plus CV-specific checks.
#23 interview stories  - members write them, a moderator checks them first, the name can be hidden.
#24 internship certs   - issued by the company, checked on the same /certificates/<code> page as events (#76).
#25 university board   - aggregate counts per university; listed only from MIN_UNI_MEMBERS members.
#26 daily streak       - one row per member per day of useful work (not just opening the site); uses #38 points.
#27 events map         - upcoming events with a city, our own and outside ones.
"""

import io
import re
import uuid
from datetime import date, timedelta
from typing import Any
from urllib.parse import urlparse

from sqlalchemy import and_, case, distinct, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.clock import today_local, utcnow
from app.core.errors import BadRequest, Forbidden, NotFound
from app.core.scam import scam_matches
from app.models import (
    CompanyProfile,
    ContactMessage,
    DailyActivity,
    Event,
    EventRegistration,
    InternshipCertificate,
    InterviewExperience,
    PointsEntry,
    Profile,
    ProfileEntry,
    TestAttempt,
    Upload,
    User,
)
from app.models.enums import AccountStatus, MEMBER_ROLES, Role
from app.schemas.event import CertificateOut
from app.schemas.phase4 import (
    CvReviewOut,
    CvTip,
    EventPin,
    InternshipCertIn,
    InternshipCertOut,
    InterviewIn,
    InterviewModerateIn,
    InterviewOut,
    ScamCheckIn,
    ScamCheckOut,
    ScamReportIn,
    ScamSign,
    StreakBadge,
    StreakOut,
    UniversityBoardOut,
    UniversityRow,
)
from app.services.notify import add_notification

# ====================================================================== #21 scam checker
FREE_MAIL = ("gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "icloud.com", "aol.com", "ymail.com",
             "proton.me", "protonmail.com", "yandex.com", "mail.com")
SHORTENERS = ("bit.ly", "tinyurl.com", "t.co", "cutt.ly", "is.gd", "rb.gy", "shorturl.at", "goo.gl", "ow.ly",
              "rebrand.ly", "t.ly", "s.id", "lnkd.in")
COMPANY_WORDS = re.compile(
    r"\b(pvt|private limited|ltd|limited|inc|llc|technologies|technology|solutions|software house|systems|"
    r"labs|studio|agency|group|company|corporation|digital|consultants?)\b", re.I)
MONEY_ASK = re.compile(
    r"\b(fee|fees|charges?|deposit|pay|payment|paise|raqam|jama|jazz ?cash|easy ?paisa|bank transfer|"
    r"send (?:rs|pkr|money)|security amount|kit|uniform)\b", re.I)
AMOUNT = re.compile(r"(?:rs\.?|pkr|₨)\s*([\d,]{3,9})|([\d,]{3,9})\s*(?:rs|pkr|rupees)\b", re.I)
PRESSURE = re.compile(
    r"\b(within (?:\d{1,2}|one|two|few) (?:hours?|hrs?|minutes?)|urgent(?:ly)?|today only|last chance|"
    r"limited seats|hurry|immediately|abhi|jaldi|only \d+ seats|apply now before|seats? left|asap)\b", re.I)
TOO_GOOD = re.compile(
    r"\b(earn (?:rs\.?|pkr)?\s*[\d,]+ (?:daily|per day|a day)|daily (?:income|earning)|guaranteed (?:income|job|salary)|"
    r"no experience (?:needed|required)|work from home and earn|online earning|data entry job|typing job|"
    r"copy[ -]?paste job|ad posting job|without interview)\b", re.I)
PRIVATE_ASK = re.compile(
    r"\b(cnic (?:copy|picture|photo|number)|id card (?:copy|picture|photo)|bank (?:account|details)|"
    r"otp|verification code|password|pin code|atm)\b", re.I)
CHAT_ONLY = re.compile(r"\b(whatsapp only|only whatsapp|telegram|contact on whatsapp|dm me|inbox me)\b", re.I)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})")
URL_RE = re.compile(r"https?://[^\s)>\]]+", re.I)

DISCLAIMER = (
    "This is advice from automatic checks, not a guarantee. A post can look clean and still be fake, or look odd and "
    "be real. Never pay to get a job, and check the company yourself."
)


def _host(url: str) -> str:
    host = (urlparse(url if "://" in url else f"https://{url}").hostname or "").lower()
    return host.removeprefix("www.")


def _same_site(host: str, domain: str) -> bool:
    return host == domain or host.endswith("." + domain) or domain.endswith("." + host)


def scam_check(data: ScamCheckIn) -> ScamCheckOut:
    text = data.text or ""
    links = [*URL_RE.findall(text), *([data.link] if data.link else [])]
    signs: list[ScamSign] = []

    words = scam_matches(text)
    if words:
        signs.append(ScamSign(level="high", title="Asks for money",
                              detail="It mentions " + ", ".join(f'"{w}"' for w in words[:5])
                              + ". Real employers never ask you to pay to apply, train or join."))
    elif MONEY_ASK.search(text) and AMOUNT.search(text):
        signs.append(ScamSign(level="high", title="Talks about paying money",
                              detail="It mentions a payment and an amount. Ask why before you send anything: "
                                     "a genuine job pays you, not the other way round."))

    if PRIVATE_ASK.search(text):
        signs.append(ScamSign(level="high", title="Asks for private details",
                              detail="It asks for things like your CNIC copy, bank details, a code or a password. "
                                     "Never share an OTP or password; share your CNIC only after a real offer letter."))

    emails = [m.lower() for m in EMAIL_RE.findall(text)]
    free = [d for d in emails if d in FREE_MAIL]
    if free:
        signs.append(ScamSign(level="medium", title="Uses a free email address",
                              detail=f"The contact email is on {free[0]}. Real companies usually write from their "
                                     "own domain (name@company.com)."))

    has_company_site = any(not _host(u).endswith(SHORTENERS) and _host(u) not in ("wa.me", "chat.whatsapp.com") for u in links)
    company_domains = [d for d in emails if d not in FREE_MAIL]
    if not COMPANY_WORDS.search(text) and not company_domains and not has_company_site:
        signs.append(ScamSign(level="medium", title="No company name",
                              detail="There is no clear company name, website or company email. Ask which company it "
                                     "is and look it up before you go further."))

    if TOO_GOOD.search(text):
        signs.append(ScamSign(level="medium", title="Sounds too good to be true",
                              detail="Easy daily earnings, guaranteed jobs or 'no interview' are classic signs of a scam."))
    else:
        amounts = [int((a or b).replace(",", "")) for a, b in AMOUNT.findall(text) if (a or b).replace(",", "").isdigit()]
        if amounts and max(amounts) >= 200_000 and re.search(r"\b(fresh|student|intern|beginner|part[ -]time|from home)\b", text, re.I):
            signs.append(ScamSign(level="medium", title="Salary looks too high",
                                  detail="A very high salary for freshers, students or part-time work is a common bait."))

    if PRESSURE.search(text):
        signs.append(ScamSign(level="medium", title="Pressure to answer quickly",
                              detail="Scammers rush you so you don't stop and check. A real employer gives you time."))

    for url in links:
        host = _host(url)
        if not host:
            continue
        if host.endswith(SHORTENERS):
            signs.append(ScamSign(level="medium", title="Hidden link",
                                  detail=f"The link uses a link shortener ({host}), so you can't see where it really goes."))
            break
        if company_domains and not any(_same_site(host, d) for d in company_domains) and host not in (
            "linkedin.com", "forms.gle", "docs.google.com", "wa.me", "chat.whatsapp.com"
        ):
            signs.append(ScamSign(level="medium", title="Link does not match the company",
                                  detail=f"The link goes to {host}, but the email is on {company_domains[0]}. "
                                         "Check that both really belong to the same company."))
            break

    if CHAT_ONLY.search(text) and not company_domains:
        signs.append(ScamSign(level="low", title="Only a chat contact",
                              detail="The only way to reach them is WhatsApp or Telegram. Ask for an official email "
                                     "or website too."))

    score = sum({"high": 3, "medium": 2, "low": 1}[s.level] for s in signs)
    high = any(s.level == "high" for s in signs)
    if high or score >= 4:
        verdict, headline = "risky", "Looks risky"
        advice = [
            "Do not pay any fee, deposit or charge.",
            "Do not share your CNIC, bank details, codes or passwords.",
            "Report it so we can warn other members.",
        ]
    elif score >= 2:
        verdict, headline = "careful", "Be careful"
        advice = [
            "Look up the company: its website, LinkedIn page and office address.",
            "Ask for an official email from the company's own domain.",
            "Search for jobs from verified companies on Tech Family Hub instead.",
        ]
    else:
        verdict, headline = "clean", "Nothing suspicious found"
        advice = [
            "Still check the company yourself before you share documents.",
            "Never pay to apply, even if everything else looks fine.",
        ]
    return ScamCheckOut(verdict=verdict, headline=headline, signs=signs, advice=advice, disclaimer=DISCLAIMER)


async def scam_report(session: AsyncSession, user: User, data: ScamReportIn) -> None:
    result = scam_check(data)
    body = (
        f"Reported from the job scam checker by {user.full_name} ({user.email}).\n"
        f"Checker said: {result.headline} ({', '.join(s.title for s in result.signs) or 'no signs'}).\n"
        + (f"Link: {data.link}\n" if data.link else "")
        + (f"Member's note: {data.note}\n" if data.note else "")
        + "\n--- Message ---\n" + (data.text or "")[:5000]
    )
    session.add(ContactMessage(name=user.full_name[:100], email=user.email, subject="Scam report (job scam checker)", message=body))
    await session.commit()


# ====================================================================== #22 CV review
SECTION_WORDS = {
    "summary": ("summary", "profile", "objective", "about me", "career objective"),
    "education": ("education", "academic", "qualification"),
    "experience": ("experience", "employment", "work history", "internship"),
    "skills": ("skills", "technical skills", "core skills", "technologies"),
    "projects": ("projects", "portfolio"),
    "contact": ("@", "phone", "contact", "mobile", "+92", "03"),
}
# Common misspellings in Pakistani CVs (wrong -> right).
MISSPELLINGS = {
    "responsibilites": "responsibilities", "responsiblities": "responsibilities", "experiance": "experience",
    "expirience": "experience", "managment": "management", "comunication": "communication",
    "communcation": "communication", "acheivement": "achievement", "acheivements": "achievements",
    "achivement": "achievement", "knowlege": "knowledge", "proficent": "proficient", "profesional": "professional",
    "developement": "development", "enviroment": "environment", "excellant": "excellent", "seperate": "separate",
    "recieve": "receive", "succesful": "successful", "sucessful": "successful", "technolgy": "technology",
    "univeristy": "university", "universty": "university", "qualifcation": "qualification", "adress": "address",
    "refrence": "reference", "refrences": "references", "langauge": "language", "langauges": "languages",
    "databse": "database", "javscript": "JavaScript", "pyhton": "Python", "teh": "the", "intrested": "interested",
    "hardworking": "hard-working", "maintainance": "maintenance", "independant": "independent",
}
WEAK_SUMMARY = re.compile(r"\b(hard[- ]?working|team player|seeking a challenging|to work in a reputed|"
                          r"best of my abilit|looking for a job|fresh graduate seeking)\b", re.I)
VERBS = re.compile(r"\b(built|led|created|designed|developed|improved|reduced|increased|launched|managed|"
                   r"delivered|automated|optimi[sz]ed|trained|won|grew|saved)\b", re.I)
FIELD_SKILLS: dict[str, tuple[str, ...]] = {
    "web_mobile": ("html", "css", "javascript", "react", "node", "flutter", "kotlin", "swift", "next", "tailwind", "php", "laravel"),
    "software_engineering": ("git", "java", "python", "c++", "c#", "sql", "testing", "oop", "api"),
    "ai": ("python", "machine learning", "pytorch", "tensorflow", "llm", "prompt", "numpy", "pandas"),
    "data_science": ("python", "sql", "pandas", "excel", "power bi", "tableau", "statistics", "numpy"),
    "uiux_design": ("figma", "adobe", "wireframe", "prototype", "user research", "xd", "canva"),
    "cybersecurity": ("network", "linux", "security", "owasp", "kali", "firewall", "siem"),
    "cloud_devops": ("aws", "azure", "docker", "kubernetes", "ci/cd", "linux", "terraform"),
    "networking": ("ccna", "routing", "switching", "tcp/ip", "network", "mikrotik"),
    "it_support": ("windows", "ms office", "hardware", "troubleshooting", "networking", "excel"),
}


def _tip(tips: list[CvTip], level: str, area: str, text: str) -> None:
    tips.append(CvTip(level=level, area=area, text=text))  # type: ignore[arg-type]


def _text_checks(text: str, fields: list[str], tips: list[CvTip]) -> int:
    low = text.lower()
    words = len(re.findall(r"\w+", text))
    for key, needles in SECTION_WORDS.items():
        if key == "contact":
            if not any(n in low for n in needles):
                _tip(tips, "fix", "Contact", "Add your phone or WhatsApp number and email at the top.")
            continue
        if not any(n in low for n in needles):
            label = {"summary": "Summary", "education": "Education", "experience": "Experience",
                     "skills": "Skills", "projects": "Projects"}[key]
            level = "improve" if key in ("projects", "summary") else "fix"
            _tip(tips, level, label, f"No {label} section found. Add one with a clear heading.")
    if words < 150:
        _tip(tips, "fix", "Length", f"The CV is very short ({words} words). Add your projects, skills and what you did.")
    elif words > 1100:
        _tip(tips, "improve", "Length", f"The CV is long ({words} words). Keep it to one or two pages: cut old or repeated points.")
    else:
        _tip(tips, "good", "Length", f"Good length ({words} words).")
    if not re.search(r"\d+\s*(%|percent|users|clients|students|projects|k\b|x\b|hours|days|months)", low):
        _tip(tips, "improve", "Achievements",
             "No numbers in your achievements. Say how much, e.g. 'Built 5 websites', 'Cut load time by 40%'.")
    else:
        _tip(tips, "good", "Achievements", "You show results with numbers. Recruiters like that.")
    if not VERBS.search(text):
        _tip(tips, "improve", "Wording", "Start points with action words: Built, Designed, Led, Improved, Automated.")
    if WEAK_SUMMARY.search(text):
        _tip(tips, "improve", "Summary",
             "Your summary uses phrases every CV has ('hard-working', 'team player'). Say what you do and what you have built.")
    found = sorted({right for wrong, right in MISSPELLINGS.items() if re.search(rf"\b{re.escape(wrong)}\b", low)})
    wrongs = sorted({wrong for wrong in MISSPELLINGS if re.search(rf"\b{re.escape(wrong)}\b", low)})
    if found:
        _tip(tips, "fix", "Spelling", "Check the spelling of: " + ", ".join(f"'{w}' ({MISSPELLINGS[w]})" for w in wrongs[:8]) + ".")
    if not re.search(r"linkedin\.com", low):
        _tip(tips, "improve", "Links", "Add your LinkedIn link.")
    if not re.search(r"github\.com|behance\.net|dribbble\.com|portfolio|https?://", low):
        _tip(tips, "improve", "Links", "Add a link to your work: GitHub, portfolio or Behance.")
    for f in fields:
        wanted = FIELD_SKILLS.get(f)
        if wanted and not any(w in low for w in wanted):
            _tip(tips, "fix", "Skills", f"No skills for your field yet. Add ones employers look for, e.g. {', '.join(wanted[:5])}.")
            break
    return words


def _score(tips: list[CvTip]) -> int:
    penalty = sum(12 if t.level == "fix" else 5 for t in tips if t.level != "good")
    return max(5, min(100, 100 - penalty))


def _extract_text(row: Upload) -> str:
    path = storage.path_of(row.stored_name)
    data = path.read_bytes()
    kind = storage.sniff(data)
    if kind == "pdf":
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        return "\n".join((page.extract_text() or "") for page in reader.pages[:8])
    if kind == "docx":
        import docx

        doc = docx.Document(io.BytesIO(data))
        parts = [p.text for p in doc.paragraphs]
        for table in doc.tables:
            for row_ in table.rows:
                parts.extend(c.text for c in row_.cells)
        return "\n".join(parts)
    raise BadRequest("Upload your CV as a PDF or Word (DOCX) file.")


async def cv_review(session: AsyncSession, user: User, file_id: uuid.UUID | None) -> CvReviewOut:
    from app.services.career_service import completeness

    p = user.profile
    if p is None or user.role not in (*MEMBER_ROLES, Role.CLIENT):
        raise Forbidden("The CV review is for members.")
    counts = dict((await session.execute(
        select(ProfileEntry.kind, func.count()).where(ProfileEntry.user_id == user.id).group_by(ProfileEntry.kind)
    )).all())
    profile_missing = completeness(user, p, counts).missing
    tips: list[CvTip] = []

    if file_id is not None:
        row = await session.get(Upload, file_id)
        if row is None or row.owner_id != user.id or row.kind != "cv":
            raise NotFound("Upload your CV first.")
        try:
            text = _extract_text(row)
        except BadRequest:
            raise
        except Exception as exc:  # broken or locked file
            raise BadRequest("We could not read this file. Save it again as PDF or Word and upload it.") from exc
        if len(text.strip()) < 40:
            raise BadRequest("We could not find text in this file (a scanned picture?). Upload a PDF made from Word or Google Docs.")
        words = _text_checks(text, list(p.fields), tips)
        await record_activity(session, user.id, "cv_review")
        await session.commit()
        return CvReviewOut(source="file", score=_score(tips), words=words, tips=tips, profile_missing=profile_missing)

    # The CV built on the site from the career profile.
    entries = (await session.execute(select(ProfileEntry).where(ProfileEntry.user_id == user.id))).scalars().all()
    by_kind: dict[str, list[dict[str, Any]]] = {}
    for e in entries:
        by_kind.setdefault(e.kind, []).append(e.data)
    parts = [p.headline or "", p.bio or ""]
    for kind in ("experience", "project", "honor"):
        for d in by_kind.get(kind, []):
            parts.append(str(d.get("description") or ""))
    text = "\n".join(parts)
    words = len(re.findall(r"\w+", text))
    if not p.bio or len(p.bio.split()) < 25:
        _tip(tips, "fix", "Summary", "Write a 3-4 line summary (About): what you do, your main skills and what you want next.")
    elif WEAK_SUMMARY.search(p.bio):
        _tip(tips, "improve", "Summary", "Your summary uses phrases every CV has. Say what you do and what you have built.")
    else:
        _tip(tips, "good", "Summary", "Your summary says who you are.")
    if not by_kind.get("education"):
        _tip(tips, "fix", "Education", "Add your education (degree, institute, years).")
    if not by_kind.get("experience") and not by_kind.get("project"):
        _tip(tips, "fix", "Experience", "Add an internship, job or at least two projects so the CV shows real work.")
    elif not by_kind.get("project"):
        _tip(tips, "improve", "Projects", "Add a project or two with a link, especially as a student or fresher.")
    descs = [str(d.get("description") or "") for k in ("experience", "project") for d in by_kind.get(k, [])]
    if descs and not any(re.search(r"\d", x) for x in descs):
        _tip(tips, "improve", "Achievements", "No numbers in your experience or projects. Say how much: users, %, time saved.")
    if any(len(x.split()) < 8 for x in descs if x) or (descs and not all(descs)):
        _tip(tips, "improve", "Experience", "Some entries have no or very short descriptions. Add 2-3 points each.")
    if len(p.skills) < 5:
        _tip(tips, "fix" if len(p.skills) < 3 else "improve", "Skills", "Add at least 5 skills with levels.")
    skill_text = " ".join(str(s.get("name", "")).lower() for s in p.skills)
    for f in p.fields:
        wanted = FIELD_SKILLS.get(f)
        if wanted and not any(w in skill_text for w in wanted):
            _tip(tips, "improve", "Skills", f"Add skills employers in your field look for, e.g. {', '.join(wanted[:5])}.")
            break
    if not p.linkedin_url:
        _tip(tips, "improve", "Links", "Add your LinkedIn link.")
    if not (p.github_url or p.portfolio_url):
        _tip(tips, "improve", "Links", "Add your GitHub or portfolio link.")
    low = text.lower()
    wrongs = sorted({w for w in MISSPELLINGS if re.search(rf"\b{re.escape(w)}\b", low)})
    if wrongs:
        _tip(tips, "fix", "Spelling", "Check the spelling of: " + ", ".join(f"'{w}' ({MISSPELLINGS[w]})" for w in wrongs[:8]) + ".")
    if words > 900:
        _tip(tips, "improve", "Length", "Your descriptions are long. Keep the CV to one or two pages.")
    await record_activity(session, user.id, "cv_review")
    await session.commit()
    return CvReviewOut(source="profile", score=_score(tips), words=words, tips=tips, profile_missing=profile_missing)


# ====================================================================== #23 interview experiences
async def _company_slugs(session: AsyncSession, ids: set[uuid.UUID]) -> dict[uuid.UUID, str]:
    if not ids:
        return {}
    rows = (await session.execute(
        select(CompanyProfile.user_id, CompanyProfile.slug).where(
            CompanyProfile.user_id.in_(ids), CompanyProfile.slug.is_not(None), CompanyProfile.submitted_at.is_not(None))
    )).all()
    return {uid: slug for uid, slug in rows}


async def _interview_out(session: AsyncSession, rows: list[InterviewExperience], viewer: User | None, *, moderator: bool = False) -> list[InterviewOut]:
    from app.services.inbox_service import people, person_ref

    authors = await people(session, {r.author_id for r in rows})
    slugs = await _company_slugs(session, {r.company_id for r in rows if r.company_id})
    out = []
    for r in rows:
        mine = bool(viewer and viewer.id == r.author_id)
        show_name = (not r.anonymous) or moderator or mine
        u = authors.get(r.author_id)
        out.append(InterviewOut(
            id=r.id, company_name=r.company_name, company_id=r.company_id,
            company_slug=slugs.get(r.company_id) if r.company_id else None, role=r.role, city=r.city, rounds=r.rounds,
            questions=r.questions, experience=r.experience, duration=r.duration, difficulty=r.difficulty, result=r.result,
            interview_month=r.interview_month, anonymous=r.anonymous,
            author=person_ref(u) if (u and show_name) else None, status=r.status,
            reject_reason=r.reject_reason if (mine or moderator) else None, created_at=r.created_at, is_mine=mine,
        ))
    return out


async def interview_submit(session: AsyncSession, user: User, data: InterviewIn) -> InterviewOut:
    if user.role not in MEMBER_ROLES:
        raise Forbidden("Interview experiences are written by members.")
    company_id = None
    if data.company_id:
        c = await session.get(User, data.company_id)
        if c is not None and c.role == Role.COMPANY and c.company_owner_id is None:
            company_id = c.id
    if company_id is None:
        # Link to the company's page when the typed name matches a verified company.
        row = (await session.execute(
            select(CompanyProfile.user_id).where(func.lower(CompanyProfile.company_name) == data.company_name.strip().lower())
        )).first()
        company_id = row[0] if row else None
    recent = (await session.execute(select(func.count()).where(
        InterviewExperience.author_id == user.id, InterviewExperience.created_at >= utcnow() - timedelta(days=1)))).scalar_one()
    if recent >= 5:
        raise BadRequest("You can share up to 5 interview experiences a day.")
    r = InterviewExperience(
        author_id=user.id, company_id=company_id, company_name=data.company_name, role=data.role, city=data.city,
        rounds=data.rounds, questions=data.questions, experience=data.experience, duration=data.duration,
        difficulty=data.difficulty, result=data.result, interview_month=data.interview_month, anonymous=data.anonymous,
    )
    session.add(r)
    await session.flush()
    admins = (await session.execute(select(User).where(User.role == Role.ADMIN, User.status == AccountStatus.ACTIVE))).scalars().all()
    for a in admins:
        if a.can("community.moderate"):
            add_notification(session, a.id, "interview_pending", f"New interview experience to check: {r.company_name}",
                             None, "/admin/community?tab=interviews")
    await record_activity(session, user.id, "interview")
    await session.commit()
    return (await _interview_out(session, [r], user))[0]


async def interviews_public(session: AsyncSession, viewer: User | None, q: str | None, company_id: uuid.UUID | None,
                            result: str | None, offset: int, limit: int) -> list[InterviewOut]:
    stmt = select(InterviewExperience).where(InterviewExperience.status == "published")
    if company_id:
        stmt = stmt.where(InterviewExperience.company_id == company_id)
    if q:
        like = f"%{q.strip().lower()[:60]}%"
        stmt = stmt.where(or_(func.lower(InterviewExperience.company_name).like(like), func.lower(InterviewExperience.role).like(like)))
    if result:
        stmt = stmt.where(InterviewExperience.result == result)
    rows = (await session.execute(stmt.order_by(InterviewExperience.created_at.desc()).offset(offset).limit(limit))).scalars().all()
    return await _interview_out(session, list(rows), viewer)


async def interviews_mine(session: AsyncSession, user: User) -> list[InterviewOut]:
    rows = (await session.execute(select(InterviewExperience).where(InterviewExperience.author_id == user.id)
                                  .order_by(InterviewExperience.created_at.desc()))).scalars().all()
    return await _interview_out(session, list(rows), user)


async def interviews_queue(session: AsyncSession, admin: User, status: str) -> list[InterviewOut]:
    rows = (await session.execute(select(InterviewExperience).where(InterviewExperience.status == status)
                                  .order_by(InterviewExperience.created_at).limit(200))).scalars().all()
    return await _interview_out(session, list(rows), admin, moderator=True)


async def interview_moderate(session: AsyncSession, admin: User, interview_id: uuid.UUID, data: InterviewModerateIn) -> InterviewOut:
    from app.services.audit import log_action
    from app.services.community_service import award

    r = await session.get(InterviewExperience, interview_id)
    if r is None:
        raise NotFound("Not found.")
    if data.action == "reject" and not (data.reason and len(data.reason) >= 5):
        raise BadRequest("Give a short reason (5+ characters), e.g. 'Names an interviewer'.")
    r.status = "published" if data.action == "publish" else "rejected"
    r.reject_reason = data.reason if data.action == "reject" else None
    r.reviewed_by = admin.id
    if data.action == "publish":
        await award(session, r.author_id, "interview_shared", r.id)
        add_notification(session, r.author_id, "interview_published", f"Your interview experience at {r.company_name} is live",
                         None, "/interviews")
    else:
        add_notification(session, r.author_id, "interview_rejected", f"Your interview experience at {r.company_name} was not published",
                         data.reason, "/interviews?mine=1")
    log_action(session, admin, f"interview.{data.action}", "interview", r.id, f"{data.action.title()}ed interview: {r.company_name}")
    await session.commit()
    return (await _interview_out(session, [r], admin, moderator=True))[0]


async def interview_delete(session: AsyncSession, user: User, interview_id: uuid.UUID) -> None:
    r = await session.get(InterviewExperience, interview_id)
    if r is None or (r.author_id != user.id and not user.can("community.moderate")):
        raise NotFound("Not found.")
    await session.delete(r)
    await session.commit()


# ====================================================================== #24 internship certificates
def _cert_out(c: InternshipCertificate) -> InternshipCertOut:
    return InternshipCertOut.model_validate(c)


async def cert_issue(session: AsyncSession, user: User, data: InternshipCertIn) -> list[InternshipCertOut]:
    from app.services.event_service import code

    if user.role != Role.COMPANY:
        raise Forbidden("Internship certificates are issued by companies.")
    if not user.company_can("certificates.issue"):
        raise Forbidden("Your company role does not allow this. Ask the company owner.")
    owner = await session.get(User, user.company_id)
    assert owner is not None
    if owner.status != AccountStatus.ACTIVE:
        raise Forbidden("Your company account is awaiting admin approval.")
    if data.end_date > today_local():
        raise BadRequest("Issue the certificate when the internship has ended.")
    cp = await session.get(CompanyProfile, owner.id)
    intern_id = None
    if data.application_id:
        from app.models import Application, Opportunity

        row = (await session.execute(
            select(Application.user_id).join(Opportunity, Opportunity.id == Application.opportunity_id)
            .where(Application.id == data.application_id, Opportunity.company_id == owner.id)
        )).first()
        intern_id = row[0] if row else None
    if intern_id is None and data.intern_email:
        u = (await session.execute(select(User).where(func.lower(User.email) == data.intern_email))).scalar_one_or_none()
        if u is not None and u.role in MEMBER_ROLES:
            intern_id = u.id
    c = InternshipCertificate(
        code=code(12), company_id=owner.id, company_name=(cp.company_name if cp and cp.company_name else owner.full_name),
        intern_id=intern_id, intern_name=data.intern_name, role=data.role, start_date=data.start_date,
        end_date=data.end_date, note=data.note, signed_by=data.signed_by, issued_by=user.id,
    )
    session.add(c)
    await session.flush()
    if intern_id:
        add_notification(session, intern_id, "certificate", f"{c.company_name} issued your internship certificate",
                         None, f"/certificates/{c.code}")
    await session.commit()
    return await cert_list_company(session, user)


async def cert_list_company(session: AsyncSession, user: User) -> list[InternshipCertOut]:
    if user.role != Role.COMPANY or not user.company_can("certificates.issue"):
        raise Forbidden("Your company role does not allow this. Ask the company owner.")
    rows = (await session.execute(select(InternshipCertificate).where(InternshipCertificate.company_id == user.company_id)
                                  .order_by(InternshipCertificate.created_at.desc()))).scalars().all()
    return [_cert_out(c) for c in rows]


async def cert_revoke(session: AsyncSession, user: User, cert_id: uuid.UUID) -> list[InternshipCertOut]:
    if user.role != Role.COMPANY or not user.company_can("certificates.issue"):
        raise Forbidden("Your company role does not allow this. Ask the company owner.")
    c = await session.get(InternshipCertificate, cert_id)
    if c is None or c.company_id != user.company_id:
        raise NotFound("Certificate not found.")
    c.revoked_at = c.revoked_at or utcnow()
    await session.commit()
    return await cert_list_company(session, user)


async def cert_list_mine(session: AsyncSession, user: User) -> list[InternshipCertOut]:
    rows = (await session.execute(select(InternshipCertificate).where(
        InternshipCertificate.intern_id == user.id, InternshipCertificate.revoked_at.is_(None))
        .order_by(InternshipCertificate.end_date.desc()))).scalars().all()
    return [_cert_out(c) for c in rows]


async def internship_certificate(session: AsyncSession, cert_code: str) -> CertificateOut | None:
    """For the public verify page (shared with event certificates, #76)."""
    c = (await session.execute(select(InternshipCertificate).where(
        InternshipCertificate.code == cert_code.strip().upper()))).scalar_one_or_none()
    if c is None:
        return None
    slug = (await _company_slugs(session, {c.company_id})).get(c.company_id)
    return CertificateOut(
        code=c.code, name=c.intern_name, event_title=c.role, event_kind="internship",
        event_date=c.created_at, role="intern", issued_at=c.created_at, kind="internship",
        company_name=c.company_name, company_slug=slug, start_date=c.start_date, end_date=c.end_date, note=c.note,
        signed_by=c.signed_by, revoked=c.revoked_at is not None,
    )


# ====================================================================== #25 university leaderboard
MIN_UNI_MEMBERS = 3


def _uni_key(name: str) -> str:
    return re.sub(r"\s+", " ", name.strip().lower())


async def university_board(session: AsyncSession) -> UniversityBoardOut:
    uni = func.lower(func.trim(Profile.institution))
    active_members = and_(User.status == AccountStatus.ACTIVE, User.role.in_([Role.STUDENT, Role.PROFESSIONAL, Role.FREELANCER]))
    base = (
        select(uni.label("u"), func.count().label("members"),
               func.sum(case((and_(Profile.avatar_id.is_not(None), Profile.bio.is_not(None), Profile.headline.is_not(None)), 1), else_=0)).label("done"),
               func.min(Profile.institution).label("name"))
        .join(User, User.id == Profile.user_id)
        .where(active_members, Profile.institution.is_not(None), func.length(func.trim(Profile.institution)) >= 3)
        .group_by(uni)
        .having(func.count() >= MIN_UNI_MEMBERS)
    )
    rows = (await session.execute(base)).all()
    if not rows:
        return UniversityBoardOut(min_members=MIN_UNI_MEMBERS, rows=[])
    keys = [r.u for r in rows]

    async def per_uni(stmt: Any) -> dict[str, int]:
        return {k: int(v) for k, v in (await session.execute(stmt)).all()}

    tests = await per_uni(
        select(uni, func.count(distinct(TestAttempt.id))).join(User, User.id == Profile.user_id)
        .join(TestAttempt, TestAttempt.user_id == Profile.user_id)
        .where(active_members, uni.in_(keys), TestAttempt.passed.is_(True)).group_by(uni))
    # Only public portfolios count as "projects shown".
    projects = await per_uni(
        select(uni, func.count(ProfileEntry.id)).join(User, User.id == Profile.user_id)
        .join(ProfileEntry, ProfileEntry.user_id == Profile.user_id)
        .where(active_members, uni.in_(keys), ProfileEntry.kind == "project", Profile.is_public.is_(True)).group_by(uni))
    events = await per_uni(
        select(uni, func.count(EventRegistration.id)).join(User, User.id == Profile.user_id)
        .join(EventRegistration, EventRegistration.user_id == Profile.user_id)
        .where(active_members, uni.in_(keys), EventRegistration.checked_in_at.is_not(None)).group_by(uni))
    out = []
    for r in rows:
        score = int(r.members) * 5 + int(r.done or 0) * 5 + tests.get(r.u, 0) * 4 + projects.get(r.u, 0) * 3 + events.get(r.u, 0) * 3
        out.append(UniversityRow(rank=0, university=str(r.name).strip(), members=int(r.members), profiles_completed=int(r.done or 0),
                                 tests_passed=tests.get(r.u, 0), projects=projects.get(r.u, 0),
                                 events_attended=events.get(r.u, 0), score=score))
    out.sort(key=lambda x: (-x.score, x.university.lower()))
    for i, row in enumerate(out[:50]):
        row.rank = i + 1
    return UniversityBoardOut(min_members=MIN_UNI_MEMBERS, rows=out[:50])


# ====================================================================== #26 daily streak
STREAK_BADGES = [(3, "streak_3", "3-day streak"), (7, "streak_7", "7-day streak"), (30, "streak_30", "30-day streak"),
                 (100, "streak_100", "100-day streak")]
STREAK_HOW = [
    "Finish a step of a learning roadmap",
    "Answer a question or post in the community",
    "Pass a skill test",
    "Apply for a job or internship",
    "Share an interview experience or review your CV",
]


async def record_activity(session: AsyncSession, user_id: uuid.UUID, kind: str) -> None:
    """#26 call when a member does something useful. Counts the day once (the caller commits). Every 7th day in a
    row adds bonus points (#38)."""
    from app.services.community_service import award

    today = today_local()
    stmt = insert(DailyActivity).values(user_id=user_id, day=today, actions=1, kinds=kind[:40])
    stmt = stmt.on_conflict_do_update(
        index_elements=["user_id", "day"],
        set_={
            "actions": DailyActivity.actions + 1,
            "kinds": case(
                (func.strpos(DailyActivity.kinds, kind) > 0, DailyActivity.kinds),
                else_=func.left(func.concat_ws(",", func.nullif(DailyActivity.kinds, ""), kind), 200),
            ),
        },
    )
    await session.execute(stmt)
    current = await _current_streak(session, user_id, today)
    if current > 0 and current % 7 == 0:
        await award(session, user_id, "streak_week", uuid.uuid5(user_id, f"streak-{today.isoformat()}"))


async def _days(session: AsyncSession, user_id: uuid.UUID, since: date) -> list[date]:
    return list((await session.execute(select(DailyActivity.day).where(
        DailyActivity.user_id == user_id, DailyActivity.day >= since).order_by(DailyActivity.day.desc()))).scalars().all())


async def _current_streak(session: AsyncSession, user_id: uuid.UUID, today: date) -> int:
    days = set(await _days(session, user_id, today - timedelta(days=400)))
    start = today if today in days else today - timedelta(days=1)
    n = 0
    while start - timedelta(days=n) in days:
        n += 1
    return n


async def streak(session: AsyncSession, user: User) -> StreakOut:
    today = today_local()
    days = sorted(set(await _days(session, user.id, today - timedelta(days=800))))
    best = run = 0
    prev: date | None = None
    for d in days:
        run = run + 1 if prev is not None and d - prev == timedelta(days=1) else 1
        best = max(best, run)
        prev = d
    current = await _current_streak(session, user.id, today)
    day_set = set(days)
    points = int((await session.execute(select(func.coalesce(func.sum(PointsEntry.points), 0)).where(
        PointsEntry.user_id == user.id))).scalar_one())
    return StreakOut(
        current=current, best=best, today_done=today in day_set,
        active_days_30=sum(1 for d in days if d > today - timedelta(days=30)), points_total=points,
        last_7=[(today - timedelta(days=6 - i)) in day_set for i in range(7)],
        badges=[StreakBadge(key=k, label=label, days=n, earned=best >= n) for n, k, label in STREAK_BADGES],
        how=STREAK_HOW,
    )


# ====================================================================== #27 events map
async def event_pins(session: AsyncSession, field: str | None, city: str | None, days: int) -> list[EventPin]:
    now = utcnow()
    stmt = select(Event).where(Event.status == "published", Event.city.is_not(None), Event.ends_at >= now,
                               Event.starts_at <= now + timedelta(days=days))
    if field:
        stmt = stmt.where(Event.field == field)
    if city:
        stmt = stmt.where(func.lower(Event.city) == city.strip().lower())
    rows = (await session.execute(stmt.order_by(Event.starts_at).limit(300))).scalars().all()
    return [EventPin(slug=e.slug, title=e.title, kind=e.kind, city=(e.city or "").strip(), starts_at=e.starts_at,
                     field=e.field, organizer=e.organizer, is_ours=not e.organizer, external_url=e.external_url)
            for e in rows]
