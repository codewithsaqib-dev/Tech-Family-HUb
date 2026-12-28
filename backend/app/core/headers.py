"""Security headers and a same-origin check for state-changing requests."""

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.config import settings

_UNSAFE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})

_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-site",
}


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        # CSRF defence in depth (cookies are already SameSite): a browser always sends Origin
        # on cross-site POST/PATCH/DELETE, so refuse any origin we do not serve.
        origin = request.headers.get("origin")
        if (
            request.method in _UNSAFE_METHODS
            and origin
            and origin.rstrip("/") not in settings.cors_origins
        ):
            return JSONResponse({"detail": "Origin not allowed."}, status_code=403)

        response = await call_next(request)
        for key, value in _HEADERS.items():
            response.headers.setdefault(key, value)
        is_docs = request.url.path.startswith(("/docs", "/redoc", "/openapi.json"))
        if not is_docs:
            response.headers.setdefault(
                "Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"
            )
            response.headers.setdefault("Cache-Control", "no-store")
        if settings.ENVIRONMENT == "production":
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=63072000; includeSubDomains"
            )
        return response
