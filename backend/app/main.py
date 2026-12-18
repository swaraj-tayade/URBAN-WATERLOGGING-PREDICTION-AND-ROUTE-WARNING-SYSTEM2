from collections import defaultdict, deque
from contextlib import asynccontextmanager
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router as api_router
from app.config import Settings, get_settings
from app.data.store import LocalDevelopmentStore
from app.services.routing_client import OpenRouteServiceClient
from app.services.supabase_client import SupabaseRepository
from app.services.weather_service import OpenMeteoWeatherService


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    settings = custom_settings or get_settings()

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        application.state.settings = settings
        application.state.weather_service = OpenMeteoWeatherService(settings)
        application.state.routing_client = OpenRouteServiceClient(settings)
        application.state.store = LocalDevelopmentStore()
        application.state.supabase_repo = SupabaseRepository(settings)
        yield

    app = FastAPI(
        title="JalPath API",
        description=(
            "Urban Waterlogging Prediction and Route Warning System for Pune commuters."
        ),
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    # Lightweight per-IP sliding window rate limiter
    request_buckets: dict[str, deque[float]] = defaultdict(deque)

    @app.middleware("http")
    async def rate_limit_middleware(request: Request, call_next):
        if request.url.path == "/api/health":
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        bucket = request_buckets[client_ip]
        while bucket and now - bucket[0] > 60.0:
            bucket.popleft()

        if len(bucket) >= settings.rate_limit_requests_per_minute:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests. Please wait a minute and try again."},
            )

        bucket.append(now)
        return await call_next(request)

    app.include_router(api_router)
    return app


app = create_app()
