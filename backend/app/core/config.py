"""Application configuration loaded from backend/.env via pydantic-settings."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE_PATH = BACKEND_ROOT / ".env"


class Settings(BaseSettings):
    """Runtime settings for UNPAM PRIDE FastAPI backend."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE_PATH),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    DAEROOM_URL: str = "https://apiv1.daeroom.my.id"
    DAEROOM_API_KEY: str
    DAEROOM_READONLY_KEY: str = ""
    DAEROOM_S3_URL: str = "https://s3.daeroom.my.id"
    DAEROOM_S3_BUCKET: str = "unpampride-assets"

    JWT_SECRET: str
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 10080

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    GOOGLE_CLIENT_ID: str = ""

    VAPID_PUBLIC_KEY: str = ""
    VAPID_PRIVATE_KEY: str = ""
    VAPID_SUBJECT: str = "mailto:admin@unpampride.id"

    LIVEKIT_URL: str = ""
    LIVEKIT_API_KEY: str = ""
    LIVEKIT_API_SECRET: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
