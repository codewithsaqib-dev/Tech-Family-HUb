import uuid
from urllib.parse import quote

from fastapi import APIRouter, Depends, Query, Request, Response, status
from fastapi.responses import JSONResponse, RedirectResponse

from app.core.config import settings
from app.core.deps import ACCESS_COOKIE, DB, REFRESH_COOKIE, SESSION_COOKIE, CurrentUser
from app.core.errors import AppError, Unauthorized
from app.core.rate_limit import client_ip, rate_limit
from app.core.security import decode_token_payload
from app.models import User
from app.models.enums import Role
from app.schemas.auth import (
    AuthOut,
    CodeIn,
    ForgotPasswordIn,
    LoginIn,
    LoginOut,
    OAuthCompleteIn,
    OAuthSignupOut,
    RecoveryCodesOut,
    RegisterIn,
    ResetPasswordIn,
    SessionOut,
    TwoFactorDisableIn,
    TwoFactorLoginIn,
    TwoFactorSetupOut,
)
from app.schemas.common import MessageOut
from app.schemas.user import UserOut
from app.services import oauth_service
from app.services.auth_service import AuthService, ClientInfo, IssuedTokens, LoginResult

router = APIRouter(prefix="/auth", tags=["auth"])

REFRESH_PATH = "/api/v1/auth"
STATE_COOKIE = "oauth_state"
STATE_PATH = "/api/v1/auth/oauth"


def client_info(request: Request) -> ClientInfo:
    return ClientInfo(
        user_agent=request.headers.get("user-agent"), ip=client_ip(request)
    )


def home_for(role: Role) -> str:
    if role == Role.ADMIN:
        return "/admin"
    if role in (Role.COMPANY, Role.CLIENT):
        return "/dashboard/company"
    return "/dashboard"


def set_auth_cookies(response: Response, user: User, tokens: IssuedTokens) -> None:
    common = {
        "secure": settings.COOKIE_SECURE,
        "samesite": settings.COOKIE_SAMESITE,
        "domain": settings.COOKIE_DOMAIN,
    }
    refresh_age = settings.REFRESH_TOKEN_DAYS * 86400
    response.set_cookie(
        ACCESS_COOKIE,
        tokens.access,
        max_age=settings.ACCESS_TOKEN_MINUTES * 60,
        httponly=True,
        path="/",
        **common,
    )
    # Refresh token only travels to /api/v1/auth/* (refresh, logout).
    response.set_cookie(
        REFRESH_COOKIE,
        tokens.refresh,
        max_age=refresh_age,
        httponly=True,
        path=REFRESH_PATH,
        **common,
    )
    # Role hint for page routing only; carries no authority (see frontend middleware).
    response.set_cookie(
        SESSION_COOKIE,
        user.role.value,
        max_age=refresh_age,
        httponly=False,
        path="/",
        **common,
    )


def clear_auth_cookies(response: Response) -> None:
    for name, path in (
        (ACCESS_COOKIE, "/"),
        (REFRESH_COOKIE, REFRESH_PATH),
        (SESSION_COOKIE, "/"),
    ):
        response.delete_cookie(
            name,
            path=path,
            domain=settings.COOKIE_DOMAIN,
            secure=settings.COOKIE_SECURE,
            httponly=name != SESSION_COOKIE,
            samesite=settings.COOKIE_SAMESITE,
        )


@router.post(
    "/register",
    response_model=AuthOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("register", 5, 600))],
)
async def register(
    data: RegisterIn, request: Request, response: Response, db: DB
) -> AuthOut:
    user, tokens = await AuthService(db, client_info(request)).register(data)
    set_auth_cookies(response, user, tokens)
    return AuthOut(user=UserOut.model_validate(user))


def _login_out(result: LoginResult, response: Response) -> LoginOut:
    if result.ticket:
        return LoginOut(ticket=result.ticket)
    assert result.tokens is not None
    set_auth_cookies(response, result.user, result.tokens)
    return LoginOut(user=UserOut.model_validate(result.user))


@router.post(
    "/login",
    response_model=LoginOut,
    dependencies=[Depends(rate_limit("login", 10, 300))],
)
async def login(
    data: LoginIn, request: Request, response: Response, db: DB
) -> LoginOut:
    """Returns the user, or `ticket` when the account also needs its 6-digit code (#48)."""
    return _login_out(await AuthService(db, client_info(request)).login(data), response)


@router.post(
    "/login/2fa",
    response_model=LoginOut,
    dependencies=[Depends(rate_limit("login_2fa", 10, 300))],
)
async def login_second_step(
    data: TwoFactorLoginIn, request: Request, response: Response, db: DB
) -> LoginOut:
    return _login_out(
        await AuthService(db, client_info(request)).login_second_step(
            data.ticket, data.code
        ),
        response,
    )


# ---------------- #48 two-factor login
@router.post("/2fa/setup", response_model=TwoFactorSetupOut)
async def two_factor_setup(user: CurrentUser, db: DB) -> TwoFactorSetupOut:
    return TwoFactorSetupOut(**await AuthService(db).two_factor_setup(user))


@router.post(
    "/2fa/enable",
    response_model=RecoveryCodesOut,
    dependencies=[Depends(rate_limit("2fa", 10, 300))],
)
async def two_factor_enable(
    data: CodeIn, user: CurrentUser, db: DB
) -> RecoveryCodesOut:
    return RecoveryCodesOut(
        recovery_codes=await AuthService(db).two_factor_enable(user, data.code)
    )


@router.post(
    "/2fa/disable",
    response_model=MessageOut,
    dependencies=[Depends(rate_limit("2fa", 10, 300))],
)
async def two_factor_disable(
    data: TwoFactorDisableIn, user: CurrentUser, db: DB
) -> MessageOut:
    await AuthService(db).two_factor_disable(user, data.password, data.code)
    return MessageOut(message="Two-factor login is off.")


@router.post(
    "/2fa/recovery-codes",
    response_model=RecoveryCodesOut,
    dependencies=[Depends(rate_limit("2fa", 10, 300))],
)
async def recovery_codes(data: CodeIn, user: CurrentUser, db: DB) -> RecoveryCodesOut:
    return RecoveryCodesOut(
        recovery_codes=await AuthService(db).new_recovery_codes(user, data.code)
    )


# ---------------- #49 active sessions (the refresh cookie travels to /api/v1/auth, so "this device" is known)
@router.get("/sessions", response_model=list[SessionOut])
async def sessions(request: Request, user: CurrentUser, db: DB) -> list[SessionOut]:
    rows = await AuthService(db).sessions(user, request.cookies.get(REFRESH_COOKIE))
    return [SessionOut.model_validate(r) for r in rows]


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def end_session(session_id: uuid.UUID, user: CurrentUser, db: DB) -> Response:
    await AuthService(db).end_session(user, session_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/sessions/end-others", response_model=MessageOut)
async def end_other_sessions(request: Request, user: CurrentUser, db: DB) -> MessageOut:
    await AuthService(db).end_other_sessions(user, request.cookies.get(REFRESH_COOKIE))
    return MessageOut(message="All other devices have been logged out.")


# ---------------- #41 Google / LinkedIn
@router.get("/oauth/providers")
async def oauth_providers() -> dict[str, list[str]]:
    return {"providers": oauth_service.enabled_providers()}


@router.get(
    "/oauth/{provider}/start", dependencies=[Depends(rate_limit("oauth", 20, 300))]
)
async def oauth_start(
    provider: str, next: str | None = Query(default=None, max_length=300)
) -> RedirectResponse:
    url, cookie = oauth_service.start(provider, next)
    resp = RedirectResponse(url, status_code=status.HTTP_302_FOUND)
    resp.set_cookie(
        STATE_COOKIE,
        cookie,
        max_age=oauth_service.STATE_MINUTES * 60,
        httponly=True,
        path=STATE_PATH,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        domain=settings.COOKIE_DOMAIN,
    )
    return resp


@router.get(
    "/oauth/{provider}/callback", dependencies=[Depends(rate_limit("oauth", 20, 300))]
)
async def oauth_callback(
    provider: str,
    request: Request,
    db: DB,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    front = settings.FRONTEND_URL.rstrip("/")

    def fail(msg: str) -> RedirectResponse:
        r = RedirectResponse(
            f"{front}/login?error={quote(msg)}", status_code=status.HTTP_302_FOUND
        )
        r.delete_cookie(STATE_COOKIE, path=STATE_PATH, domain=settings.COOKIE_DOMAIN)
        return r

    cookie = request.cookies.get(STATE_COOKIE)
    payload = decode_token_payload(cookie, "oauth_state") if cookie else None
    if (
        error
        or not code
        or not state
        or payload is None
        or payload.get("p") != provider
        or oauth_service.state_digest(cookie or "") != state
    ):
        return fail("Sign-in was cancelled or took too long. Please try again.")
    try:
        ident = await oauth_service.fetch_identity(provider, code)
        result = await oauth_service.OAuthService(db, client_info(request)).sign_in(
            provider, ident
        )
    except AppError as exc:
        return fail(exc.detail)
    if isinstance(
        result, str
    ):  # a new person: choose a role and fill the short form first
        resp = RedirectResponse(
            f"{front}/join?oauth={quote(result)}", status_code=status.HTTP_302_FOUND
        )
    elif result.ticket:
        resp = RedirectResponse(
            f"{front}/login?ticket={quote(result.ticket)}",
            status_code=status.HTTP_302_FOUND,
        )
    else:
        assert result.tokens is not None
        target = oauth_service.safe_next(str(payload.get("next") or "")) or home_for(
            result.user.role
        )
        resp = RedirectResponse(f"{front}{target}", status_code=status.HTTP_302_FOUND)
        set_auth_cookies(resp, result.user, result.tokens)
    resp.delete_cookie(STATE_COOKIE, path=STATE_PATH, domain=settings.COOKIE_DOMAIN)
    return resp


@router.get("/oauth/signup", response_model=OAuthSignupOut)
async def oauth_signup(
    token: str = Query(min_length=20, max_length=3000),
) -> OAuthSignupOut:
    p = oauth_service.OAuthService.read_signup(token)
    return OAuthSignupOut(
        email=str(p["email"]), full_name=str(p["name"]), provider=str(p["p"])
    )


@router.post(
    "/oauth/complete",
    response_model=AuthOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("register", 5, 600))],
)
async def oauth_complete(
    data: OAuthCompleteIn, request: Request, response: Response, db: DB
) -> AuthOut:
    user, tokens = await oauth_service.OAuthService(db, client_info(request)).complete(
        data
    )
    set_auth_cookies(response, user, tokens)
    return AuthOut(user=UserOut.model_validate(user))


@router.post(
    "/refresh",
    response_model=AuthOut,
    dependencies=[Depends(rate_limit("refresh", 30, 60))],
)
async def refresh(request: Request, response: Response, db: DB) -> AuthOut | Response:
    try:
        user, tokens = await AuthService(db, client_info(request)).refresh(
            request.cookies.get(REFRESH_COOKIE)
        )
    except Unauthorized:
        # Clear stale cookies so the browser stops sending them.
        failed = JSONResponse(
            {"detail": "Session expired. Please log in again."}, status_code=401
        )
        clear_auth_cookies(failed)
        return failed
    set_auth_cookies(response, user, tokens)
    return AuthOut(user=UserOut.model_validate(user))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, db: DB) -> Response:
    await AuthService(db).logout(request.cookies.get(REFRESH_COOKIE))
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_auth_cookies(response)
    return response


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user)


@router.post(
    "/forgot-password",
    response_model=MessageOut,
    dependencies=[Depends(rate_limit("forgot", 5, 900))],
)
async def forgot_password(data: ForgotPasswordIn, db: DB) -> MessageOut:
    await AuthService(db).forgot_password(data.email)
    return MessageOut(
        message="If an account exists for this email, a reset link has been sent."
    )


@router.post(
    "/reset-password",
    response_model=MessageOut,
    dependencies=[Depends(rate_limit("reset", 10, 900))],
)
async def reset_password(data: ResetPasswordIn, db: DB) -> MessageOut:
    """#29: new password from the reset link. Ends every session; the user logs in again."""
    await AuthService(db).reset_password(data.token, data.password)
    return MessageOut(message="Your password has been changed. You can log in now.")
