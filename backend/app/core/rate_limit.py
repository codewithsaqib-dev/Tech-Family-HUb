"""Rate limiter. In memory (one server) by default; with REDIS_URL set the counts live in Redis,
so every server and worker shares them (#117). If Redis is unreachable it falls back to memory."""

import logging
import time
from collections import deque
from collections.abc import Callable
from threading import Lock

from fastapi import Request

from app.core.config import settings
from app.core.errors import TooManyRequests

_MAX_KEYS = 50_000


class InMemoryRateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = {}
        self._lock = Lock()

    def hit(self, key: str, limit: int, window_seconds: int) -> bool:
        """Records one hit. Returns False when the key is over its limit."""
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            if len(self._hits) > _MAX_KEYS:
                self._purge(cutoff)
            q = self._hits.setdefault(key, deque())
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            return True

    def _purge(self, cutoff: float) -> None:
        for k in [k for k, q in self._hits.items() if not q or q[-1] <= cutoff]:
            del self._hits[k]

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class RedisRateLimiter:
    """Fixed-window counter per key in Redis (INCR + EXPIRE in one round trip)."""

    def __init__(self, url: str) -> None:
        import redis  # optional dependency

        self._redis = redis.Redis.from_url(url, socket_timeout=0.3, socket_connect_timeout=0.3)
        self._fallback = InMemoryRateLimiter()
        self._log = logging.getLogger("app.rate_limit")

    def hit(self, key: str, limit: int, window_seconds: int) -> bool:
        bucket = int(time.time() // window_seconds)
        rkey = f"thf:rl:{key}:{bucket}"
        try:
            pipe = self._redis.pipeline()
            pipe.incr(rkey)
            pipe.expire(rkey, window_seconds + 5)
            count = int(pipe.execute()[0])
        except Exception:  # noqa: BLE001 - Redis down must not take the site down
            self._log.warning("Redis rate limiter unavailable, using memory")
            return self._fallback.hit(key, limit, window_seconds)
        return count <= limit

    def reset(self) -> None:
        self._fallback.reset()


def _make_limiter() -> InMemoryRateLimiter | RedisRateLimiter:
    if settings.REDIS_URL:
        try:
            return RedisRateLimiter(settings.REDIS_URL)
        except ImportError:
            logging.getLogger("app.rate_limit").warning("REDIS_URL is set but the redis package is missing; using memory")
    return InMemoryRateLimiter()


limiter = _make_limiter()


def client_ip(request: Request) -> str:
    """Client IP, read from X-Forwarded-For when PROXY_HOPS trusted proxies sit in front."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded and settings.PROXY_HOPS > 0:
        parts = [p.strip() for p in forwarded.split(",") if p.strip()]
        if parts:
            return parts[-min(settings.PROXY_HOPS, len(parts))]
    return request.client.host if request.client else "unknown"


def rate_limit(
    bucket: str, limit: int, window_seconds: int
) -> Callable[[Request], None]:
    """FastAPI dependency: `dependencies=[Depends(rate_limit("login", 10, 300))]`."""

    def _dependency(request: Request) -> None:
        if not limiter.hit(f"{bucket}:{client_ip(request)}", limit, window_seconds):
            raise TooManyRequests(
                "Too many attempts. Please wait a few minutes and try again."
            )

    return _dependency
