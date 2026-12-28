from enum import StrEnum


class Role(StrEnum):
    STUDENT = "student"
    PROFESSIONAL = "professional"
    FREELANCER = "freelancer"
    COMPANY = "company"
    CLIENT = "client"
    ADMIN = "admin"


MEMBER_ROLES = frozenset({Role.STUDENT, Role.PROFESSIONAL, Role.FREELANCER})
POSTER_ROLES = frozenset({Role.COMPANY, Role.CLIENT})
SIGNUP_ROLES = frozenset(Role) - {Role.ADMIN}
# Roles that wait for admin approval after sign-up.
VERIFIED_ROLES = frozenset({Role.COMPANY})


class AccountStatus(StrEnum):
    ACTIVE = "active"
    PENDING_VERIFICATION = "pending_verification"
    REJECTED = "rejected"
    # Set by an admin (#21): cannot log in until reactivated.
    SUSPENDED = "suspended"


# Statuses that may not log in or use the API.
BLOCKED_STATUSES = frozenset({AccountStatus.REJECTED, AccountStatus.SUSPENDED})


class ExperienceLevel(StrEnum):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    EXPERT = "expert"


class FieldKey(StrEnum):
    SOFTWARE_ENGINEERING = "software_engineering"
    COMPUTER_SCIENCE = "computer_science"
    IT = "it"
    AI = "ai"
    DATA_SCIENCE = "data_science"
    PROMPT_ENGINEERING = "prompt_engineering"
    DEEP_LEARNING = "deep_learning"
    CLOUD_DEVOPS = "cloud_devops"
    NETWORKING = "networking"
    CYBERSECURITY = "cybersecurity"
    ROBOTICS_IOT = "robotics_iot"
    UIUX_DESIGN = "uiux_design"
    WEB_MOBILE = "web_mobile"
    IT_SUPPORT = "it_support"


class LookingFor(StrEnum):
    JOB = "job"
    INTERNSHIP = "internship"
    LEARNING = "learning"
    COLLABORATION = "collaboration"
    CLIENTS = "clients"
    MENTORING = "mentoring"
    HIRING = "hiring"


class OpportunityType(StrEnum):
    JOB = "job"
    INTERNSHIP = "internship"
    FREELANCE = "freelance"
    COLLABORATION = "collaboration"
    # #37 new types and #104 campus hiring drives.
    SCHOLARSHIP = "scholarship"
    COMPETITION = "competition"
    FELLOWSHIP = "fellowship"
    OPEN_SOURCE = "open_source"
    HIRING_DRIVE = "hiring_drive"


class OpportunityStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    # Set automatically once the deadline has passed (#64).
    EXPIRED = "expired"
    # Closed by the company itself (#22); can be re-posted, which sends it back for review.
    CLOSED = "closed"


class ReportReason(StrEnum):
    FAKE_JOB = "fake_job"
    ASKED_MONEY = "asked_money"
    WRONG_INFO = "wrong_info"
    OTHER = "other"


class ReportStatus(StrEnum):
    OPEN = "open"
    DISMISSED = "dismissed"
    ACTION_TAKEN = "action_taken"


class AdminPermission(StrEnum):
    """Admin AREAS (#9). Fix List 2 #2: inside each area a person gets exact actions ("opportunities.approve");
    see app/core/permissions.py. `user.can(AdminPermission.X)` means "may open area X". The Super Admin can do
    everything and is the only one who manages the team and its roles."""

    OPPORTUNITIES = "opportunities"
    COMPANIES = "companies"
    MEMBERS = "members"
    REPORTS = "reports"
    MESSAGES = "messages"
    ANNOUNCEMENTS = "announcements"
    COMMUNITY = "community"
    EVENTS = "events"
    CONTENT = "content"


ALL_ADMIN_PERMISSIONS: tuple[str, ...] = tuple(p.value for p in AdminPermission)
