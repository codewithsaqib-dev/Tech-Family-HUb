from fastapi import APIRouter, Depends, Query, Request, Response, status

from app.core.deps import DB, CurrentUser
from app.core.rate_limit import rate_limit
from app.routers.auth import clear_auth_cookies, client_info, set_auth_cookies
from app.schemas.auth import ChangeEmailIn, ChangePasswordIn, DeleteAccountIn
from app.schemas.common import MessageOut, Page
from app.schemas.opportunity import ApplicationItemOut, SavedItemOut
from app.schemas.user import ProfileUpdateIn, UserOut
from app.services.auth_service import AuthService
from app.services.user_service import UserService

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
async def get_me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user)


@router.patch("/me", response_model=UserOut)
async def update_me(data: ProfileUpdateIn, user: CurrentUser, db: DB) -> UserOut:
    return await UserService(db).update_me(user, data)


@router.get("/me/saved", response_model=Page[SavedItemOut])
async def my_saved(
    user: CurrentUser,
    db: DB,
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
) -> Page[SavedItemOut]:
    return await UserService(db).saved(user, cursor, limit)


@router.get("/me/applications", response_model=Page[ApplicationItemOut])
async def my_applications(
    user: CurrentUser,
    db: DB,
    cursor: str | None = Query(default=None, max_length=200),
    limit: int | None = Query(default=None, ge=1, le=50),
) -> Page[ApplicationItemOut]:
    return await UserService(db).applications(user, cursor, limit)


@router.post(
    "/me/password",
    response_model=MessageOut,
    dependencies=[Depends(rate_limit("change_password", 5, 900))],
)
async def change_password(
    data: ChangePasswordIn, user: CurrentUser, request: Request, response: Response, db: DB
) -> MessageOut:
    """#28: logs out every other device; this browser gets a fresh session."""
    tokens = await AuthService(db, client_info(request)).change_password(
        user, data.current_password, data.new_password
    )
    set_auth_cookies(response, user, tokens)
    return MessageOut(
        message="Your password has been changed. Other devices have been logged out."
    )


@router.post(
    "/me/email",
    response_model=UserOut,
    dependencies=[Depends(rate_limit("change_email", 5, 900))],
)
async def change_email(
    data: ChangeEmailIn, user: CurrentUser, request: Request, response: Response, db: DB
) -> UserOut:
    """Fix List 2 #4: change the login email (current password needed). Other devices are logged out."""
    tokens = await AuthService(db, client_info(request)).change_email(user, data.new_email, data.password)
    set_auth_cookies(response, user, tokens)
    return UserOut.model_validate(user)


@router.delete(
    "/me",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(rate_limit("delete_account", 5, 900))],
)
async def delete_me(data: DeleteAccountIn, user: CurrentUser, db: DB) -> Response:
    """#28: deletes the account permanently. Body: {"password": "...", "confirm": "DELETE"}."""
    await AuthService(db).delete_account(user, data.password)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_auth_cookies(response)
    return response
