import asyncio
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.config import Settings, get_settings
from app.data.locations_seed import (
    LocationHydrologyRecord,
    get_monitored_locations_with_gis,
    to_location_summary,
)
from app.data.store import LocalDevelopmentStore
from app.models.schemas import (
    AlertItem,
    GeocodingSearchResult,
    HealthResponse,
    LocationWithPrediction,
    PredictionResult,
    RiskLevel,
    RouteAlternativesRequest,
    RouteAlternativesResponse,
    RouteAnalyzeRequest,
    RouteAnalyzeResponse,
    WaterloggingReportCreate,
    WaterloggingReportRecord,
    WeatherForecastResponse,
)
from app.services.alert_service import build_alerts_from_predictions_and_reports
from app.services.prediction_engine import evaluate_location_prediction
from app.services.route_risk_engine import analyze_routes_against_predictions
from app.services.routing_client import OpenRouteServiceClient, RoutingProviderError
from app.services.supabase_client import SupabaseRepository
from app.services.weather_service import OpenMeteoWeatherService, WeatherServiceError

router = APIRouter(prefix="/api", tags=["jalpath"])

DEFAULT_PUNE_LAT = 18.5165
DEFAULT_PUNE_LNG = 73.8415


def get_weather_service(request: Request) -> OpenMeteoWeatherService:
    return request.app.state.weather_service


def get_routing_client(request: Request) -> OpenRouteServiceClient:
    return request.app.state.routing_client


def get_store(request: Request) -> LocalDevelopmentStore:
    return request.app.state.store


def get_supabase_repo(request: Request) -> SupabaseRepository:
    return request.app.state.supabase_repo


async def _compute_all_predictions(
    weather_service: OpenMeteoWeatherService,
    store: LocalDevelopmentStore,
    settings: Settings,
    force_refresh: bool = False,
) -> list[PredictionResult]:
    if force_refresh:
        weather_service.clear_cache()

    records = get_monitored_locations_with_gis()

    async def _fetch_one(rec: LocationHydrologyRecord) -> PredictionResult:
        weather: Optional[WeatherForecastResponse] = None
        try:
            weather = await weather_service.get_forecast(
                latitude=rec.latitude,
                longitude=rec.longitude,
                area_label=rec.area,
                city="Pune",
            )
        except WeatherServiceError:
            weather = None
        return evaluate_location_prediction(rec, weather, settings)

    predictions = list(await asyncio.gather(*(_fetch_one(r) for r in records)))
    store.save_predictions(predictions)
    return predictions


@router.get("/health", response_model=HealthResponse)
async def health_check(
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    records = get_monitored_locations_with_gis()
    return HealthResponse(
        status="ok",
        environment=settings.environment,
        database_mode="supabase" if settings.has_supabase_credentials else "local_sqlite",
        routing_configured=settings.has_openrouteservice_key,
        monitored_locations_count=len(records),
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.get("/weather/forecast", response_model=WeatherForecastResponse)
async def get_weather_forecast(
    lat: float = Query(default=DEFAULT_PUNE_LAT, ge=-90, le=90),
    lng: float = Query(default=DEFAULT_PUNE_LNG, ge=-180, le=180),
    area_label: str = Query(default="Pune Central & Inner Suburbs", max_length=120),
    weather_service: OpenMeteoWeatherService = Depends(get_weather_service),
    store: LocalDevelopmentStore = Depends(get_store),
) -> WeatherForecastResponse:
    try:
        forecast = await weather_service.get_forecast(
            latitude=lat,
            longitude=lng,
            area_label=area_label,
            city="Pune",
        )
    except WeatherServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    store.save_weather_snapshot(forecast)
    return forecast


@router.get("/locations", response_model=list[LocationWithPrediction])
async def list_monitored_locations(
    risk: Optional[RiskLevel] = Query(default=None),
    weather_service: OpenMeteoWeatherService = Depends(get_weather_service),
    store: LocalDevelopmentStore = Depends(get_store),
    settings: Settings = Depends(get_settings),
) -> list[LocationWithPrediction]:
    records = get_monitored_locations_with_gis()
    predictions = await _compute_all_predictions(weather_service, store, settings)
    pred_by_id = {p.location_id: p for p in predictions}

    combined: list[LocationWithPrediction] = []
    for rec in records:
        pred = pred_by_id[rec.id]
        if risk is not None and pred.risk_level != risk:
            continue
        combined.append(LocationWithPrediction(location=to_location_summary(rec), prediction=pred))
    return combined


@router.get("/locations/{location_id}", response_model=LocationWithPrediction)
async def get_monitored_location(
    location_id: str,
    weather_service: OpenMeteoWeatherService = Depends(get_weather_service),
    store: LocalDevelopmentStore = Depends(get_store),
    settings: Settings = Depends(get_settings),
) -> LocationWithPrediction:
    records = get_monitored_locations_with_gis()
    target = next((r for r in records if r.id == location_id), None)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Monitored location '{location_id}' not found.",
        )

    weather: Optional[WeatherForecastResponse] = None
    try:
        weather = await weather_service.get_forecast(
            latitude=target.latitude,
            longitude=target.longitude,
            area_label=target.area,
            city="Pune",
        )
    except WeatherServiceError:
        weather = None

    prediction = evaluate_location_prediction(target, weather, settings)
    store.save_predictions([prediction])
    return LocationWithPrediction(location=to_location_summary(target), prediction=prediction)


@router.get("/predictions", response_model=list[PredictionResult])
async def list_predictions(
    weather_service: OpenMeteoWeatherService = Depends(get_weather_service),
    store: LocalDevelopmentStore = Depends(get_store),
    settings: Settings = Depends(get_settings),
) -> list[PredictionResult]:
    return await _compute_all_predictions(weather_service, store, settings)


@router.get("/predictions/{location_id}", response_model=PredictionResult)
async def get_prediction_for_location(
    location_id: str,
    weather_service: OpenMeteoWeatherService = Depends(get_weather_service),
    store: LocalDevelopmentStore = Depends(get_store),
    settings: Settings = Depends(get_settings),
) -> PredictionResult:
    result = await get_monitored_location(location_id, weather_service, store, settings)
    return result.prediction


@router.post("/predictions/run", response_model=list[PredictionResult])
async def run_predictions(
    weather_service: OpenMeteoWeatherService = Depends(get_weather_service),
    store: LocalDevelopmentStore = Depends(get_store),
    supabase_repo: SupabaseRepository = Depends(get_supabase_repo),
    settings: Settings = Depends(get_settings),
) -> list[PredictionResult]:
    predictions = await _compute_all_predictions(
        weather_service, store, settings, force_refresh=True
    )
    if supabase_repo.is_enabled:
        for pred in predictions:
            try:
                await supabase_repo.insert_prediction(pred)
            except Exception:
                # Local SQLite snapshot remains persisted even if optional remote mirror fails
                pass
    return predictions


@router.get("/geocoding/search", response_model=list[GeocodingSearchResult])
async def search_places(
    q: str = Query(..., min_length=2, max_length=120),
    limit: int = Query(default=6, ge=1, le=10),
    routing_client: OpenRouteServiceClient = Depends(get_routing_client),
) -> list[GeocodingSearchResult]:
    try:
        return await routing_client.search_places(query=q, limit=limit)
    except RoutingProviderError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc


@router.post("/routes/alternatives", response_model=RouteAlternativesResponse)
async def get_route_alternatives(
    payload: RouteAlternativesRequest,
    routing_client: OpenRouteServiceClient = Depends(get_routing_client),
) -> RouteAlternativesResponse:
    if (
        payload.origin.lat == payload.destination.lat
        and payload.origin.lng == payload.destination.lng
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Origin and destination coordinates must be different.",
        )
    try:
        return await routing_client.get_route_alternatives(
            origin=payload.origin,
            destination=payload.destination,
            origin_label=payload.origin_label or "Origin",
            destination_label=payload.destination_label or "Destination",
            request_alternatives=payload.request_alternatives,
        )
    except RoutingProviderError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc


@router.post("/routes/analyze", response_model=RouteAnalyzeResponse)
async def analyze_routes(
    payload: RouteAnalyzeRequest,
    routing_client: OpenRouteServiceClient = Depends(get_routing_client),
    weather_service: OpenMeteoWeatherService = Depends(get_weather_service),
    store: LocalDevelopmentStore = Depends(get_store),
    settings: Settings = Depends(get_settings),
) -> RouteAnalyzeResponse:
    if (
        payload.origin.lat == payload.destination.lat
        and payload.origin.lng == payload.destination.lng
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Origin and destination coordinates must be different.",
        )

    try:
        alt_response = await routing_client.get_route_alternatives(
            origin=payload.origin,
            destination=payload.destination,
            origin_label=payload.origin_label or "Origin",
            destination_label=payload.destination_label or "Destination",
            request_alternatives=payload.request_alternatives,
        )
    except RoutingProviderError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc

    predictions = await _compute_all_predictions(weather_service, store, settings)
    return analyze_routes_against_predictions(
        origin_label=alt_response.origin_label,
        destination_label=alt_response.destination_label,
        raw_routes=alt_response.routes,
        predictions=predictions,
        settings=settings,
        provider_note=alt_response.note,
    )


@router.get("/alerts", response_model=list[AlertItem])
async def list_alerts(
    risk: Optional[RiskLevel] = Query(default=None),
    weather_service: OpenMeteoWeatherService = Depends(get_weather_service),
    store: LocalDevelopmentStore = Depends(get_store),
    settings: Settings = Depends(get_settings),
) -> list[AlertItem]:
    predictions = await _compute_all_predictions(weather_service, store, settings)
    reports = store.list_reports(limit=25)
    alerts = build_alerts_from_predictions_and_reports(predictions, reports)
    store.save_alerts(alerts)

    if risk is not None:
        return [item for item in alerts if item.risk_level == risk]
    return alerts


@router.post(
    "/reports",
    response_model=WaterloggingReportRecord,
    status_code=status.HTTP_201_CREATED,
)
async def submit_waterlogging_report(
    payload: WaterloggingReportCreate,
    store: LocalDevelopmentStore = Depends(get_store),
    supabase_repo: SupabaseRepository = Depends(get_supabase_repo),
) -> WaterloggingReportRecord:
    record = store.create_report(payload)
    if supabase_repo.is_enabled:
        try:
            await supabase_repo.insert_report(record)
        except Exception:
            pass
    return record
