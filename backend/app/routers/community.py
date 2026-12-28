import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response

from app.core.deps import DB, CommunityAdmin, CurrentUser, OptionalUser, Perm

# Fix List 2 #2: exact permissions inside the Community area.
Moderate = Perm("community.moderate")
Polls = Perm("community.polls")
Ambassadors = Perm("community.ambassadors")
Mentors = Perm("community.mentors")
from app.core.rate_limit import rate_limit
from app.models.enums import FieldKey
from app.schemas.common import APIModel
from app.schemas.community import (
    AmbassadorApplyIn,
    AmbassadorDashboard,
    AmbassadorOut,
    CommentIn,
    ContentReportOut,
    DecideIn,
    GroupIn,
    GroupMemberOut,
    GroupOut,
    InviteOut,
    JoinRequestIn,
    LeaderboardOut,
    MentorIn,
    MentorOut,
    MentorshipDecideIn,
    MentorshipIn,
    MentorshipOut,
    ModerateIn,
    PollIn,
    PollOut,
    PostDetail,
    PostIn,
    PostKind,
    PostOut,
    PostUpdate,
    ReportActionIn,
    ReportIn,
    TaskIn,
    TaskOut,
)
from app.services.community_service import GroupService, GrowthService, PollService, PostService

router = APIRouter(tags=["community"])
Target = Literal["post", "comment"]


class OnIn(APIModel):
    on: bool = True


class OptionIn(APIModel):
    option: int


class StatusIn(APIModel):
    status: str


# ---------------- posts ----------------
@router.get("/posts", response_model=list[PostOut])
async def list_posts(
    db: DB, viewer: OptionalUser, kind: PostKind, q: str | None = Query(default=None, max_length=80),
    field: FieldKey | None = None, tag: str | None = Query(default=None, max_length=40), group: uuid.UUID | None = None,
    company: uuid.UUID | None = None, sort: Literal["new", "top", "unanswered"] = "new", mine: bool = False,
    offset: int = Query(default=0, ge=0, le=5000), limit: int = Query(default=20, ge=1, le=50),
) -> list[PostOut]:
    return await PostService(db).browse(viewer, kind=kind, q=q, field=field.value if field else None, tag=tag, group_id=group,
                                        company_id=company, sort=sort, mine=mine, offset=offset, limit=limit)


@router.post("/posts", response_model=PostOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("post_create", 15, 3600))])
async def create_post(data: PostIn, user: CurrentUser, db: DB) -> PostOut:
    return await PostService(db).create(user, data)


@router.get("/posts/{post_id}", response_model=PostDetail)
async def get_post(post_id: uuid.UUID, db: DB, viewer: OptionalUser) -> PostDetail:
    return await PostService(db).get(post_id, viewer)


@router.put("/posts/{post_id}", response_model=PostOut)
async def update_post(post_id: uuid.UUID, data: PostUpdate, user: CurrentUser, db: DB) -> PostOut:
    return await PostService(db).update(user, post_id, data)


@router.delete("/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_post(post_id: uuid.UUID, user: CurrentUser, db: DB) -> Response:
    await PostService(db).delete(user, post_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/posts/{post_id}/comments", response_model=PostDetail, dependencies=[Depends(rate_limit("comment", 40, 3600))])
async def comment(post_id: uuid.UUID, data: CommentIn, user: CurrentUser, db: DB) -> PostDetail:
    return await PostService(db).comment(user, post_id, data)


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(comment_id: uuid.UUID, user: CurrentUser, db: DB) -> Response:
    await PostService(db).delete_comment(user, comment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/vote/{target}/{target_id}")
async def vote(target: Target, target_id: uuid.UUID, data: OnIn, user: CurrentUser, db: DB) -> dict[str, int]:
    return {"score": await PostService(db).vote(user, target, target_id, data.on)}


@router.post("/posts/{post_id}/accept/{comment_id}", response_model=PostDetail)
async def accept(post_id: uuid.UUID, comment_id: uuid.UUID, user: CurrentUser, db: DB) -> PostDetail:
    return await PostService(db).accept(user, post_id, comment_id)


@router.post("/posts/{post_id}/join", response_model=PostDetail)
async def join_teamup(post_id: uuid.UUID, data: JoinRequestIn, user: CurrentUser, db: DB) -> PostDetail:
    return await PostService(db).request_join(user, post_id, data.message)


@router.patch("/post-requests/{request_id}", response_model=PostDetail)
async def decide_request(request_id: uuid.UUID, data: DecideIn, user: CurrentUser, db: DB) -> PostDetail:
    return await PostService(db).decide_request(user, request_id, data.status)


@router.post("/posts/{post_id}/open", response_model=PostOut)
async def set_open(post_id: uuid.UUID, data: OnIn, user: CurrentUser, db: DB) -> PostOut:
    return await PostService(db).set_open(user, post_id, data.on)


@router.post("/report/{target}/{target_id}", status_code=status.HTTP_204_NO_CONTENT)
async def report(target: Target, target_id: uuid.UUID, data: ReportIn, user: CurrentUser, db: DB) -> Response:
    await PostService(db).report(user, target, target_id, data)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/admin/community/queue", response_model=list[PostOut])
async def queue(admin: CommunityAdmin, db: DB) -> list[PostOut]:
    return await PostService(db).queue(admin)


@router.patch("/admin/posts/{post_id}", response_model=PostOut)
async def moderate(post_id: uuid.UUID, data: ModerateIn, admin: Moderate, db: DB) -> PostOut:
    return await PostService(db).moderate(admin, post_id, data.status)


@router.get("/admin/content-reports", response_model=list[ContentReportOut])
async def content_reports(admin: CommunityAdmin, db: DB, status_filter: str = Query(default="open", alias="status")) -> list[ContentReportOut]:
    return await PostService(db).reports(status_filter)


@router.patch("/admin/content-reports/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
async def act_report(report_id: uuid.UUID, data: ReportActionIn, admin: Moderate, db: DB) -> Response:
    await PostService(db).act_report(admin, report_id, data)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------- groups ----------------
@router.get("/groups", response_model=list[GroupOut])
async def groups(db: DB, viewer: OptionalUser, kind: Literal["study", "chapter", "circle"] | None = None,
                 city: str | None = Query(default=None, max_length=80)) -> list[GroupOut]:
    return await GroupService(db).browse(viewer, kind, city)


@router.post("/groups", response_model=GroupOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("group_create", 5, 3600))])
async def create_group(data: GroupIn, user: CurrentUser, db: DB) -> GroupOut:
    return await GroupService(db).create(user, data)


@router.get("/groups/{slug}", response_model=GroupOut)
async def group(slug: str, db: DB, viewer: OptionalUser) -> GroupOut:
    return await GroupService(db).get(slug, viewer)


@router.put("/groups/{group_id}", response_model=GroupOut)
async def update_group(group_id: uuid.UUID, data: GroupIn, user: CurrentUser, db: DB) -> GroupOut:
    return await GroupService(db).update(user, group_id, data)


@router.post("/groups/{group_id}/join", response_model=GroupOut)
async def join_group(group_id: uuid.UUID, data: JoinRequestIn, user: CurrentUser, db: DB) -> GroupOut:
    return await GroupService(db).join(user, group_id, data.message)


@router.post("/groups/{group_id}/leave", response_model=GroupOut)
async def leave_group(group_id: uuid.UUID, user: CurrentUser, db: DB) -> GroupOut:
    return await GroupService(db).leave(user, group_id)


@router.get("/groups/{group_id}/members", response_model=list[GroupMemberOut])
async def group_members(group_id: uuid.UUID, user: CurrentUser, db: DB) -> list[GroupMemberOut]:
    return await GroupService(db).members(user, group_id)


@router.post("/groups/{group_id}/members/{user_id}", response_model=list[GroupMemberOut])
async def decide_member(group_id: uuid.UUID, user_id: uuid.UUID, data: OnIn, user: CurrentUser, db: DB) -> list[GroupMemberOut]:
    return await GroupService(db).decide(user, group_id, user_id, data.on)


# ---------------- polls ----------------
@router.get("/polls", response_model=list[PollOut])
async def polls(db: DB, viewer: OptionalUser, active: bool = True) -> list[PollOut]:
    return await PollService(db).browse(viewer, active)


@router.post("/polls/{poll_id}/vote", response_model=PollOut)
async def poll_vote(poll_id: uuid.UUID, data: OptionIn, user: CurrentUser, db: DB) -> PollOut:
    return await PollService(db).vote(user, poll_id, data.option)


@router.post("/admin/polls", response_model=PollOut, status_code=status.HTTP_201_CREATED)
async def create_poll(data: PollIn, admin: Polls, db: DB) -> PollOut:
    return await PollService(db).create(admin, data)


@router.post("/admin/polls/{poll_id}/close", response_model=PollOut)
async def close_poll(poll_id: uuid.UUID, admin: Polls, db: DB) -> PollOut:
    return await PollService(db).close(admin, poll_id)


# ---------------- points, invites ----------------
@router.get("/leaderboard", response_model=LeaderboardOut)
async def leaderboard(db: DB, viewer: OptionalUser, month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$")) -> LeaderboardOut:
    return await GrowthService(db).leaderboard(viewer, month)


@router.get("/invite", response_model=InviteOut)
async def invite(user: CurrentUser, db: DB) -> InviteOut:
    return await GrowthService(db).invite(user)


# ---------------- ambassadors ----------------
@router.get("/ambassadors", response_model=list[AmbassadorOut])
async def ambassadors(db: DB) -> list[AmbassadorOut]:
    return await GrowthService(db).ambassadors("active", False)


@router.get("/ambassador", response_model=AmbassadorDashboard)
async def ambassador_dashboard(user: CurrentUser, db: DB) -> AmbassadorDashboard:
    return await GrowthService(db).ambassador_dashboard(user)


@router.post("/ambassador/apply", response_model=AmbassadorDashboard)
async def apply_ambassador(data: AmbassadorApplyIn, user: CurrentUser, db: DB) -> AmbassadorDashboard:
    return await GrowthService(db).apply_ambassador(user, data)


@router.post("/ambassador/tasks/{task_id}", response_model=AmbassadorDashboard)
async def task_done(task_id: uuid.UUID, data: OnIn, user: CurrentUser, db: DB) -> AmbassadorDashboard:
    return await GrowthService(db).task_done(user, task_id, data.on)


@router.get("/admin/ambassadors", response_model=list[AmbassadorOut])
async def admin_ambassadors(admin: CommunityAdmin, db: DB) -> list[AmbassadorOut]:
    return await GrowthService(db).ambassadors(None, True)


@router.patch("/admin/ambassadors/{user_id}", response_model=list[AmbassadorOut])
async def set_ambassador(user_id: uuid.UUID, data: StatusIn, admin: Ambassadors, db: DB) -> list[AmbassadorOut]:
    if data.status not in ("active", "removed", "pending"):
        from app.core.errors import BadRequest

        raise BadRequest("Unknown status.")
    return await GrowthService(db).set_ambassador(admin, user_id, data.status)


@router.get("/admin/ambassador-tasks", response_model=list[TaskOut])
async def admin_tasks(admin: CommunityAdmin, db: DB) -> list[TaskOut]:
    return await GrowthService(db).tasks()


@router.post("/admin/ambassador-tasks", response_model=list[TaskOut], status_code=status.HTTP_201_CREATED)
async def add_task(data: TaskIn, admin: Ambassadors, db: DB) -> list[TaskOut]:
    return await GrowthService(db).add_task(admin, data)


@router.delete("/admin/ambassador-tasks/{task_id}", response_model=list[TaskOut])
async def delete_task(task_id: uuid.UUID, admin: Ambassadors, db: DB) -> list[TaskOut]:
    return await GrowthService(db).delete_task(admin, task_id)


# ---------------- mentorship ----------------
@router.get("/mentors", response_model=list[MentorOut])
async def mentors(db: DB, field: FieldKey | None = None) -> list[MentorOut]:
    return await GrowthService(db).mentors("approved", field.value if field else None)


@router.get("/mentors/me", response_model=MentorOut | None)
async def my_mentor(user: CurrentUser, db: DB) -> MentorOut | None:
    return await GrowthService(db).my_mentor(user)


@router.post("/mentors/me", response_model=MentorOut)
async def become_mentor(data: MentorIn, user: CurrentUser, db: DB) -> MentorOut:
    return await GrowthService(db).become_mentor(user, data)


@router.post("/mentors/{mentor_id}/request", response_model=list[MentorshipOut], dependencies=[Depends(rate_limit("mentor_request", 10, 86400))])
async def request_session(mentor_id: uuid.UUID, data: MentorshipIn, user: CurrentUser, db: DB) -> list[MentorshipOut]:
    return await GrowthService(db).request_session(user, mentor_id, data)


@router.get("/mentorship", response_model=list[MentorshipOut])
async def sessions(user: CurrentUser, db: DB) -> list[MentorshipOut]:
    return await GrowthService(db).sessions(user)


@router.patch("/mentorship/{request_id}", response_model=list[MentorshipOut])
async def decide_session(request_id: uuid.UUID, data: MentorshipDecideIn, user: CurrentUser, db: DB) -> list[MentorshipOut]:
    return await GrowthService(db).decide_session(user, request_id, data)


@router.get("/admin/mentors", response_model=list[MentorOut])
async def admin_mentors(admin: CommunityAdmin, db: DB, status_filter: str = Query(default="pending", alias="status")) -> list[MentorOut]:
    return await GrowthService(db).mentors(status_filter, None)


@router.patch("/admin/mentors/{user_id}", response_model=list[MentorOut])
async def set_mentor(user_id: uuid.UUID, data: StatusIn, admin: Mentors, db: DB) -> list[MentorOut]:
    if data.status not in ("approved", "removed"):
        from app.core.errors import BadRequest

        raise BadRequest("Unknown status.")
    return await GrowthService(db).set_mentor(admin, user_id, data.status)
