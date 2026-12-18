from pathlib import Path
from functools import lru_cache
from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
BACKEND_ENV_PATH = Path(__file__).resolve().parents[1] / ".env"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=[str(ROOT_ENV_PATH), str(BACKEND_ENV_PATH)],
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = Field(default="development", alias="ENVIRONMENT")
    frontend_url: str = Field(default="http://localhost:5173", alias="FRONTEND_URL")
    backend_host: str = Field(default="0.0.0.0", alias="BACKEND_HOST")
    backend_port: int = Field(default=8000, alias="BACKEND_PORT")

    openrouteservice_api_key: str = Field(default="", alias="OPENROUTESERVICE_API_KEY")
    weather_api_base_url: str = Field(
        default="https://api.open-meteo.com/v1", alias="WEATHER_API_BASE_URL"
    )

    supabase_url: str = Field(default="", alias="SUPABASE_URL")
    supabase_key: str = Field(default="", alias="SUPABASE_KEY")

    # Configurable prediction thresholds (example synopsis values: 10 cm and 30 cm)
    risk_low_max_cm: float = Field(default=10.0, gt=0, alias="RISK_LOW_MAX_CM")
    risk_medium_max_cm: float = Field(default=30.0, gt=0, alias="RISK_MEDIUM_MAX_CM")
    default_rainfall_duration_minutes: int = Field(
        default=60, ge=10, le=360, alias="DEFAULT_RAINFALL_DURATION_MINUTES"
    )
    route_proximity_meters: float = Field(default=250.0, gt=0, alias="ROUTE_PROXIMITY_METERS")

    # Caching and HTTP timeouts
    weather_cache_ttl_seconds: int = 600
    external_api_timeout_seconds: float = 10.0
    rate_limit_requests_per_minute: int = 90

    @field_validator("weather_api_base_url", "frontend_url", "supabase_url")
    @classmethod
    def strip_trailing_slash(cls, value: str) -> str:
        return value.strip().rstrip("/")

    @model_validator(mode="after")
    def validate_thresholds(self) -> "Settings":
        if self.risk_low_max_cm >= self.risk_medium_max_cm:
            raise ValueError("RISK_LOW_MAX_CM must be strictly less than RISK_MEDIUM_MAX_CM")
        return self

    @property
    def cors_origins(self) -> list[str]:
        origins = [o.strip() for o in self.frontend_url.split(",") if o.strip()]
        if self.environment.lower() == "development":
            for dev_origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
                if dev_origin not in origins:
                    origins.append(dev_origin)
        return origins

    @property
    def has_openrouteservice_key(self) -> bool:
        return bool(self.openrouteservice_api_key.strip())

    @property
    def has_supabase_credentials(self) -> bool:
        return bool(self.supabase_url.strip() and self.supabase_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
