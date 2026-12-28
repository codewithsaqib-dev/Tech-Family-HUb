"""Importing this package registers every table on Base.metadata."""

from app.models.admin_action import AdminAction
from app.models.announcement import Announcement
from app.models.application import Application, CandidateNote, SavedSearch, TalentShortlist
from app.models.application_click import ApplicationClick
from app.models.base import Base
from app.models.career import Endorsement, ProfileEntry, ProfileView, Recommendation
from app.models.company import CompanyProfile, Follow, WatchlistEntry
from app.models.community import (
    Ambassador,
    AmbassadorTask,
    AmbassadorTaskDone,
    Comment,
    ContentReport,
    Group,
    GroupMember,
    Mentor,
    MentorshipRequest,
    PointsEntry,
    Poll,
    PollVote,
    Post,
    PostRequest,
    Vote,
)
from app.models.contact_message import ContactMessage
from app.models.content import ContentItem, Roadmap, RoadmapProgress, SiteSetting
from app.models.freelance import Availability, ClientProject, FreelanceReview, Gig, GigOrder, Invoice, Proposal
from app.models.event import Event, EventJudge, EventRegistration, HackScore, HackTeam
from app.models.messaging import Conversation, ConversationReport, Message
from app.models.notification import Notification
from app.models.oauth_account import OAuthAccount
from app.models.opportunity import Opportunity
from app.models.profile import Profile
from app.models.refresh_token import RefreshToken
from app.models.report import OpportunityReport
from app.models.saved_opportunity import SavedOpportunity
from app.models.skill_test import SkillTest, TestAttempt
from app.models.upload import Upload
from app.models.user import User
from app.models.staff_role import StaffRole
from app.models.phase4 import DailyActivity, InternshipCertificate, InterviewExperience

__all__ = [
    "StaffRole",
    "DailyActivity",
    "InternshipCertificate",
    "InterviewExperience",
    "ContentItem",
    "Roadmap",
    "RoadmapProgress",
    "SiteSetting",
    "Event",
    "EventJudge",
    "EventRegistration",
    "HackScore",
    "HackTeam",
    "Ambassador",
    "AmbassadorTask",
    "AmbassadorTaskDone",
    "Comment",
    "ContentReport",
    "Group",
    "GroupMember",
    "Mentor",
    "MentorshipRequest",
    "PointsEntry",
    "Poll",
    "PollVote",
    "Post",
    "PostRequest",
    "Vote",
    "AdminAction",
    "Announcement",
    "Application",
    "CandidateNote",
    "CompanyProfile",
    "Follow",
    "SavedSearch",
    "TalentShortlist",
    "WatchlistEntry",
    "ApplicationClick",
    "Base",
    "ContactMessage",
    "Conversation",
    "ConversationReport",
    "Endorsement",
    "Message",
    "Notification",
    "Opportunity",
    "OpportunityReport",
    "Profile",
    "ProfileEntry",
    "ProfileView",
    "Recommendation",
    "RefreshToken",
    "SavedOpportunity",
    "SkillTest",
    "TestAttempt",
    "Upload",
    "User",
    "Availability",
    "ClientProject",
    "FreelanceReview",
    "Gig",
    "GigOrder",
    "Invoice",
    "Proposal",
    "OAuthAccount",
]
