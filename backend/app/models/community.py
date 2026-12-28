"""Community module: one posts engine for Q&A (#33), forums (#88), showcase (#13), team-up (#36),
company reviews (#132), success stories (#25) and the feedback box (#93); groups for study groups (#81),
city chapters (#87) and the Women in Tech circle (#91); polls (#89); points (#38); invites (#45);
campus ambassadors (#44); mentorship (#17); content reports."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import Boolean, CheckConstraint, Date, ForeignKey, Index, Integer, String, Text, UniqueConstraint, Uuid, false, text
from sqlalchemy.dialects.postgresql import ARRAY, CITEXT, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UTCDateTime, UUIDPrimaryKey

POST_KINDS = ("question", "discussion", "showcase", "teamup", "review", "story", "feedback")


class Post(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "posts"

    author_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    kind: Mapped[str] = mapped_column(String(15), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    field: Mapped[str | None] = mapped_column(String(40), nullable=True)
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list, server_default=text("'{}'::text[]"))
    link_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    image_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True)
    group_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("groups.id", ondelete="CASCADE"), nullable=True)
    # Kind-specific: tech_stack (showcase), skills_needed + open (teamup), company_id + rating (review).
    extra: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb"))
    # published, pending (needs admin approval), hidden (by admins), closed (team-up filled / question closed)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="published", server_default="published")
    accepted_comment_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    score: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default=text("0"))
    comment_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default=text("0"))

    __table_args__ = (
        CheckConstraint(
            "kind IN ('question','discussion','showcase','teamup','review','story','feedback')", name="kind_known"
        ),
        CheckConstraint("status IN ('published','pending','hidden','closed')", name="status_known"),
        Index("ix_posts_kind_status_created_at", "kind", "status", text("created_at DESC")),
        Index("ix_posts_group_id_created_at", "group_id", text("created_at DESC")),
        Index("ix_posts_author_id", "author_id"),
    )


class Comment(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "comments"

    post_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
    author_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    score: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default=text("0"))
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="published", server_default="published")

    __table_args__ = (
        CheckConstraint("char_length(body) BETWEEN 1 AND 5000", name="body_length"),
        CheckConstraint("status IN ('published','hidden')", name="status_known"),
        Index("ix_comments_post_id_created_at", "post_id", "created_at"),
    )


class Vote(Base):
    """Upvotes on posts and comments (one per member)."""

    __tablename__ = "votes"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    target_kind: Mapped[str] = mapped_column(String(10), primary_key=True)
    target_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))


class PostRequest(UUIDPrimaryKey, Timestamps, Base):
    """#36 "I want to join" on a team-up post; the poster accepts or declines."""

    __tablename__ = "post_requests"

    post_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    message: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="pending", server_default="pending")

    __table_args__ = (
        UniqueConstraint("post_id", "user_id", name="uq_post_requests_post_user"),
        CheckConstraint("status IN ('pending','accepted','declined')", name="status_known"),
    )


class ContentReport(UUIDPrimaryKey, Timestamps, Base):
    """Report button on posts and comments (spam, abuse, wrong information)."""

    __tablename__ = "content_reports"

    target_kind: Mapped[str] = mapped_column(String(10), nullable=False)
    target_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    reporter_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    reason: Mapped[str] = mapped_column(String(20), nullable=False)
    details: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    status: Mapped[str] = mapped_column(String(15), nullable=False, default="open", server_default="open")

    __table_args__ = (
        UniqueConstraint("target_kind", "target_id", "reporter_id", name="uq_content_reports_once"),
        CheckConstraint("status IN ('open','dismissed','action_taken')", name="status_known"),
        Index("ix_content_reports_status", "status"),
    )


class Group(UUIDPrimaryKey, Timestamps, Base):
    """#81 study groups, #87 city chapters, #91 the Women in Tech circle."""

    __tablename__ = "groups"

    kind: Mapped[str] = mapped_column(String(10), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    slug: Mapped[str] = mapped_column(CITEXT(), nullable=False, unique=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    topic: Mapped[str | None] = mapped_column(String(80), nullable=True)
    # Live classes happen on Google Meet: the link is shown to members only.
    meet_link: Mapped[str | None] = mapped_column(String(300), nullable=True)
    schedule: Mapped[str | None] = mapped_column(String(200), nullable=True)
    lead_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    # Private: posts and member list only for members. Approval: the lead (or an admin) accepts each request.
    is_private: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    requires_approval: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="active", server_default="active")

    __table_args__ = (
        CheckConstraint("kind IN ('study','chapter','circle')", name="kind_known"),
        CheckConstraint("status IN ('pending','active','archived')", name="status_known"),
        CheckConstraint("slug ~ '^[a-z0-9][a-z0-9-]{2,59}$'", name="slug_format"),
    )


class GroupMember(Base):
    __tablename__ = "group_members"

    group_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("groups.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="active", server_default="active")
    role: Mapped[str] = mapped_column(String(10), nullable=False, default="member", server_default="member")
    message: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))

    __table_args__ = (
        CheckConstraint("status IN ('pending','active')", name="status_known"),
        CheckConstraint("role IN ('member','lead')", name="role_known"),
        Index("ix_group_members_user_id", "user_id"),
    )


class Poll(UUIDPrimaryKey, Timestamps, Base):
    """#89 quick questions from admins ("Which workshop next?")."""

    __tablename__ = "polls"

    question: Mapped[str] = mapped_column(String(200), nullable=False)
    options: Mapped[list[str]] = mapped_column(JSONB, nullable=False)
    closes_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    created_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=text("true"))


class PollVote(Base):
    __tablename__ = "poll_votes"

    poll_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("polls.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    option: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))


class PointsEntry(UUIDPrimaryKey, Base):
    """#38 points ledger. One row per reason per item, so points can't be earned twice for the same thing."""

    __tablename__ = "points_ledger"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    points: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(String(40), nullable=False)
    ref_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))

    __table_args__ = (
        UniqueConstraint("user_id", "reason", "ref_id", name="uq_points_ledger_once"),
        Index("ix_points_ledger_created_at", "created_at"),
    )


class Ambassador(Timestamps, Base):
    """#44 campus ambassadors: a student account an admin approves for one university."""

    __tablename__ = "ambassadors"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    university: Mapped[str] = mapped_column(String(150), nullable=False)
    motivation: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="pending", server_default="pending")
    approved_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    __table_args__ = (CheckConstraint("status IN ('pending','active','removed')", name="status_known"),)


class AmbassadorTask(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "ambassador_tasks"

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    created_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)


class AmbassadorTaskDone(Base):
    __tablename__ = "ambassador_task_done"

    task_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("ambassador_tasks.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    done_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, server_default=text("now()"))


class Mentor(Timestamps, Base):
    """#17 mentors: senior members, approved by admins."""

    __tablename__ = "mentors"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    fields: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False)
    experience: Mapped[str] = mapped_column(Text, nullable=False)
    availability: Mapped[str] = mapped_column(String(300), nullable=False)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="pending", server_default="pending")
    approved_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    __table_args__ = (CheckConstraint("status IN ('pending','approved','removed')", name="status_known"),)


class MentorshipRequest(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "mentorship_requests"

    mentor_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    student_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    topic: Mapped[str] = mapped_column(String(150), nullable=False)
    message: Mapped[str] = mapped_column(String(1500), nullable=False)
    proposed_time: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="pending", server_default="pending")
    response: Mapped[str | None] = mapped_column(String(1000), nullable=True)

    __table_args__ = (
        CheckConstraint("status IN ('pending','accepted','declined','done')", name="status_known"),
        Index("ix_mentorship_requests_mentor_id", "mentor_id"),
        Index("ix_mentorship_requests_student_id", "student_id"),
    )
