from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_PLACEHOLDER_SECRET = "replace-with-a-long-random-string-of-at-least-32-characters"


class Settings(BaseSettings):
    """All configuration comes from environment variables / backend/.env."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    APP_NAME: str = "Tech Family Hub API"
    ENVIRONMENT: Literal["development", "production", "test"] = "development"
    LOG_LEVEL: str = "INFO"

    # PostgreSQL only (asyncpg). The API uses the least-privilege app role;
    # migrations use the schema owner (falls back to DATABASE_URL if unset).
    DATABASE_URL: str
    MIGRATION_DATABASE_URL: str | None = None
    DB_POOL_SIZE: int = Field(default=10, ge=1, le=100)
    DB_MAX_OVERFLOW: int = Field(default=10, ge=0, le=100)
    DB_POOL_TIMEOUT: int = Field(default=30, ge=1, le=300)
    DB_POOL_RECYCLE: int = Field(default=1800, ge=60)
    DB_STATEMENT_TIMEOUT_MS: int = Field(default=15000, ge=0)
    DB_ECHO: bool = False

    SECRET_KEY: str = Field(min_length=32)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_MINUTES: int = Field(default=15, ge=1, le=120)
    REFRESH_TOKEN_DAYS: int = Field(default=7, ge=1, le=90)
    PASSWORD_RESET_MINUTES: int = Field(default=30, ge=5, le=1440)

    COOKIE_SECURE: bool = True
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    COOKIE_DOMAIN: str | None = None

    CORS_ORIGINS: str = "http://localhost:3000"
    FRONTEND_URL: str = "http://localhost:3000"
    PROXY_HOPS: int = Field(default=1, ge=0, le=5)

    TIMEZONE: str = "Asia/Karachi"

    # Uploaded files (profile photos, certificates, CVs, company documents) are kept on the server's disk.
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_MB: int = Field(default=5, ge=1, le=50)

    # Optional outside services. Leave empty to keep the feature switched off.
    GOOGLE_CLIENT_ID: str = ""  # #41 "Continue with Google"
    GOOGLE_CLIENT_SECRET: str = ""
    LINKEDIN_CLIENT_ID: str = ""  # #41 "Continue with LinkedIn"
    LINKEDIN_CLIENT_SECRET: str = ""
    API_PUBLIC_URL: str = "http://localhost:3000"  # where the browser reaches /api/v1 (for login callbacks)
    FACEBOOK_PAGE_ID: str = (
        ""  # #124 auto-post approved jobs and events to the Facebook page
    )
    FACEBOOK_PAGE_TOKEN: str = ""
    SENTRY_DSN: str = ""  # #114 error alerts (sentry-sdk is in requirements; empty = off)
    REDIS_URL: str = ""  # #117 shared rate limits across servers, e.g. redis://localhost:6379/0 (empty = in memory)

    # #40 / Fix List 2 #18: approving a company is the admin's own decision. When true, the API still refuses to
    # approve a company whose profile is incomplete; when false (the default) the admin sees a warning instead.
    COMPANY_VERIFICATION_STRICT: bool = False
    # #48 two-factor login. Fix List 2 #3: optional for everyone (a reminder after login, not a wall).
    # Set true only if you ever want to force admins and companies to turn it on.
    REQUIRE_2FA_STAFF: bool = False

    ADMIN_EMAIL: str | None = None
    ADMIN_PASSWORD: str | None = None
    ADMIN_NAME: str = "Tech Family Hub Admin"

    @field_validator("DATABASE_URL", "MIGRATION_DATABASE_URL")
    @classmethod
    def _asyncpg_only(cls, v: str | None) -> str | None:
        if v and not v.startswith("postgresql+asyncpg://"):
            raise ValueError("Use a PostgreSQL URL starting with postgresql+asyncpg://")
        return v or None

    @field_validator("COOKIE_DOMAIN", mode="before")
    @classmethod
    def _empty_domain(cls, v: str | None) -> str | None:
        return v or None

    @model_validator(mode="after")
    def _production_guards(self) -> "Settings":
        if self.ENVIRONMENT == "production":
            if self.SECRET_KEY == _PLACEHOLDER_SECRET:
                raise ValueError("Set a real SECRET_KEY in production.")
            if not self.COOKIE_SECURE:
                raise ValueError("COOKIE_SECURE must be true in production.")
        return self

    @property
    def cors_origins(self) -> list[str]:
        return [
            o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()
        ]

    @property
    def migration_database_url(self) -> str:
        return self.MIGRATION_DATABASE_URL or self.DATABASE_URL


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]


settings = get_settings()
