"""Fix List 2 #2 and #17: roles and permissions, built once and used in two places.

* The admin team (site staff: admins, managers, salesmen, moderators, content writers...).
* A company's own team (manager, recruiter, HR, computer operator...).

A permission is "<area>.<action>", e.g. "opportunities.approve". A role is a name the Super Admin (or the company
owner) types, plus a list of permissions; a person gets one role and may get extra permissions on top of it.
The person's effective permissions are stored on users.admin_permissions, so checks never need a join.

`user.can("opportunities")` (an area, no dot) means "may open this area" (has any permission in it);
`user.can("opportunities.approve")` means exactly that action.
"""

from collections.abc import Iterable

# (area, label, [(action, label), ...]) in the order the Team page shows them.
ADMIN_CATALOG: list[tuple[str, str, list[tuple[str, str]]]] = [
    (
        "opportunities",
        "Opportunities",
        [
            ("view", "See posts"),
            ("approve", "Approve"),
            ("reject", "Reject"),
            ("edit", "Edit"),
            ("delete", "Delete"),
            ("feature", "Pin / feature"),
            ("bulk", "Bulk actions"),
            ("export", "Export (CSV)"),
        ],
    ),
    (
        "companies",
        "Companies",
        [
            ("view", "See companies"),
            ("verify", "Verify / approve"),
            ("reject", "Reject"),
            ("suspend", "Suspend / reactivate"),
            ("follow_up", "Follow up incomplete profiles"),
            ("watchlist", "Scammer watch list"),
        ],
    ),
    (
        "members",
        "Members",
        [
            ("view", "See members"),
            ("suspend", "Suspend"),
            ("reactivate", "Reactivate"),
            ("verify", "Verified member badge"),
            ("export", "Export (CSV, personal data)"),
        ],
    ),
    (
        "community",
        "Community",
        [
            ("view", "See the community queue"),
            ("moderate", "Approve / hide posts, interviews, reviews"),
            ("tests", "Review skill tests"),
            ("mentors", "Approve mentors"),
            ("ambassadors", "Campus ambassadors and tasks"),
            ("polls", "Polls"),
        ],
    ),
    (
        "events",
        "Events",
        [
            ("view", "See events and registrations"),
            ("manage", "Add and edit events"),
            ("checkin", "Check people in"),
        ],
    ),
    (
        "content",
        "Content",
        [
            ("view", "See content"),
            ("edit", "Add and edit blog, resources, roadmaps, partners"),
            ("delete", "Delete content"),
            ("site", "Site texts, support page and maintenance mode"),
        ],
    ),
    ("reports", "Reports", [("view", "See reports"), ("act", "Act on reports")]),
    ("messages", "Contact messages", [("view", "Read messages"), ("reply", "Mark as handled")]),
    ("announcements", "Announcement bar", [("manage", "Write and show announcements")]),
]

COMPANY_CATALOG: list[tuple[str, str, list[tuple[str, str]]]] = [
    ("jobs", "Jobs", [("post", "Post jobs"), ("edit", "Edit and re-post jobs"), ("delete", "Close jobs and delete notes")]),
    ("applicants", "Applicants", [("view", "See applicants and change their status")]),
    ("messages", "Messages", [("reply", "See and reply to messages")]),
    ("tests", "Skill tests", [("manage", "Make and run skill tests")]),
    ("talent", "Talent", [("view", "Talent list and candidate notes")]),
    ("profile", "Company profile", [("view", "See the company profile"), ("edit", "Edit the company profile")]),
    ("analytics", "Analytics", [("view", "See views, clicks and saves")]),
    ("certificates", "Internship certificates", [("issue", "Issue and cancel internship certificates")]),
]


def _keys(catalog: list[tuple[str, str, list[tuple[str, str]]]]) -> frozenset[str]:
    return frozenset(f"{area}.{action}" for area, _, actions in catalog for action, _ in actions)


ADMIN_PERMISSION_KEYS = _keys(ADMIN_CATALOG)
COMPANY_PERMISSION_KEYS = _keys(COMPANY_CATALOG)

# Phase 2 tick boxes (#9 of the first fix list) -> the new permissions (used by migration 0013).
LEGACY_ADMIN_MAP: dict[str, list[str]] = {
    "opportunities": [k for k in ADMIN_PERMISSION_KEYS if k.startswith("opportunities.") and k != "opportunities.export"],
    "companies": [k for k in ADMIN_PERMISSION_KEYS if k.startswith("companies.")],
    "members": ["members.view", "members.suspend", "members.reactivate", "members.verify"],
    "export": ["members.export", "opportunities.export"],
    "reports": ["reports.view", "reports.act"],
    "messages": ["messages.view", "messages.reply"],
    "announcements": ["announcements.manage"],
    "community": [k for k in ADMIN_PERMISSION_KEYS if k.startswith("community.")],
    "content": [k for k in ADMIN_PERMISSION_KEYS if k.startswith(("content.", "events."))],
}


def clean(perms: Iterable[str], scope: str) -> list[str]:
    """Known permissions only, sorted and without duplicates."""
    known = ADMIN_PERMISSION_KEYS if scope == "admin" else COMPANY_PERMISSION_KEYS
    return sorted({p for p in perms if p in known})


def unknown(perms: Iterable[str], scope: str) -> list[str]:
    known = ADMIN_PERMISSION_KEYS if scope == "admin" else COMPANY_PERMISSION_KEYS
    return sorted({p for p in perms if p not in known})


def has(perms: Iterable[str], need: str) -> bool:
    """`need` is an exact permission ("area.action") or an area ("area": any permission in it)."""
    if "." in need:
        return need in perms
    prefix = need + "."
    return any(p.startswith(prefix) for p in perms)


def catalog_out(scope: str) -> list[dict[str, object]]:
    cat = ADMIN_CATALOG if scope == "admin" else COMPANY_CATALOG
    return [
        {"area": area, "label": label, "actions": [{"key": f"{area}.{a}", "label": al} for a, al in actions]}
        for area, label, actions in cat
    ]
