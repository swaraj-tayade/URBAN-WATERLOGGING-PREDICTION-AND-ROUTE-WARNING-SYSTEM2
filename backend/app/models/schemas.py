from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


RiskLevel = Literal["low", "medium", "high"]
DataQuality = Literal["verified", "estimated", "demonstration"]
PredictionStatus = Literal["available", "unavailable"]
DrainageCapacityStatus = Literal["within_capacity", "near_capacity", "exceeded", "unavailable"]
AlertCategory = Literal["forecast_prediction", "user_report", "verified_observation"]


class Coordinates(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str = "jalpath-backend"
    environment: str
    database_mode: Literal["supabase", "local_sqlite"]
    weather_provider: str = "open-meteo"
    routing_configured: bool
    monitored_locations_count: int
    timestamp: str


class HourlyForecastPoint(BaseModel):
    timestamp: str
    time_label: str
    temperature_c: Optional[float] = None
    precipitation_mm: Optional[float] = None
    rain_mm: Optional[float] = None
    precipitation_probability: Optional[int] = None
    weather_code: Optional[int] = None
    condition: str
    intensity_label: str


class WeatherForecastResponse(BaseModel):
    city: str
    area_label: str
    latitude: float
    longitude: float
    current_temperature_c: Optional[float] = None
    current_condition: str
    current_rainfall_mm_hr: Optional[float] = None
    current_intensity: str
    next_three_hours_total_mm: Optional[float] = None
    next_six_hours_total_mm: Optional[float] = None
    increases_waterlogging_risk: bool
    commuter_advisory: str
    hourly: list[HourlyForecastPoint]
    last_updated: str
    source: Literal["open-meteo"] = "open-meteo"
    attribution: str = "Weather forecast data by Open-Meteo.com"
    cached: bool = False


class TerrainSummary(BaseModel):
    elevation_m: Optional[float] = None
    slope_deg: Optional[float] = None
    flow_direction: Optional[str] = None
    flow_accumulation: Optional[float] = None
    catchment_area_ha: Optional[float] = None
    low_point_area_m2: Optional[float] = None
    terrain_status: Literal["imported", "missing_gis_import"]
    gis_source: str


class DrainageParameters(BaseModel):
    cross_sectional_area_m2: Optional[float] = None
    hydraulic_radius_m: Optional[float] = None
    drain_slope: Optional[float] = None
    manning_n: Optional[float] = None
    measured_capacity_m3s: Optional[float] = None
    drainage_status: Literal["measured", "estimated", "missing"]


class MonitoredLocationSummary(BaseModel):
    id: str
    name: str
    area: str
    road_segment: str
    coordinates: Coordinates
    data_quality: DataQuality
    verification_status: str
    data_source: str
    measurement_date: str
    terrain: TerrainSummary
    drainage: DrainageParameters


class PredictionResult(BaseModel):
    location_id: str
    location_name: str
    area: str
    road_segment: str
    coordinates: Coordinates
    status: PredictionStatus
    risk_level: Optional[RiskLevel] = None
    predicted_depth_cm: Optional[float] = None
    forecast_period: str
    rainfall_input_mm_hr: Optional[float] = None
    precipitation_probability: Optional[int] = None
    drainage_capacity_status: DrainageCapacityStatus
    runoff_q_m3s: Optional[float] = None
    drain_capacity_qd_m3s: Optional[float] = None
    excess_flow_m3s: Optional[float] = None
    confidence: Literal["high", "medium", "low", "unavailable"]
    data_quality: DataQuality
    verification_status: str
    road_condition: str
    recommended_action: str
    assumptions: list[str]
    unavailable_reason: Optional[str] = None
    last_updated: str


class LocationWithPrediction(BaseModel):
    location: MonitoredLocationSummary
    prediction: PredictionResult


class GeocodingSearchResult(BaseModel):
    id: str
    label: str
    area: str
    coordinates: Coordinates
    source: Literal["openrouteservice", "pune_directory"]


class RouteAlternativesRequest(BaseModel):
    origin: Coordinates
    destination: Coordinates
    origin_label: Optional[str] = None
    destination_label: Optional[str] = None
    request_alternatives: bool = True


class RouteAlternativeRaw(BaseModel):
    route_id: str
    summary: str
    distance_km: float
    duration_minutes: float
    path_coordinates: list[tuple[float, float]]
    instructions: list[str] = []


class RouteAlternativesResponse(BaseModel):
    origin_label: str
    destination_label: str
    routes: list[RouteAlternativeRaw]
    provider: Literal["openrouteservice"] = "openrouteservice"
    note: Optional[str] = None
    generated_at: str


class RouteAnalyzeRequest(BaseModel):
    origin: Coordinates
    destination: Coordinates
    origin_label: Optional[str] = None
    destination_label: Optional[str] = None
    request_alternatives: bool = True


class AnalyzedRoute(BaseModel):
    id: str
    title: str
    is_recommended: bool
    via_summary: str
    estimated_minutes: float
    distance_km: float
    overall_risk: RiskLevel
    high_risk_count: int
    medium_risk_count: int
    monitored_locations_near_route: int
    encountered_location_ids: list[str]
    encountered_locations: list[PredictionResult]
    recommendation_reason: str
    warning_message: Optional[str] = None
    path_coordinates: list[tuple[float, float]]
    instructions: list[str] = []


class RouteAnalyzeResponse(BaseModel):
    origin_label: str
    destination_label: str
    routes: list[AnalyzedRoute]
    recommended_route_id: str
    coverage_notice: str
    provider_note: Optional[str] = None
    generated_at: str


class DemoScenario(BaseModel):
    id: str
    label: str
    rainfall_intensity_mm_hr: float = Field(..., ge=0, le=300)
    duration_minutes: int = Field(..., ge=10, le=360)
    drainage_scale: float = Field(..., gt=0, le=3)
    terrain_slope_deg: float = Field(..., ge=0, le=45)
    elevation_m: Optional[float] = Field(default=None, ge=-500, le=5000)
    catchment_scale: float = Field(..., gt=0, le=3)
    low_point_scale: float = Field(..., gt=0, le=3)


class DemoPredictionRequest(BaseModel):
    scenario_id: str = "normal"
    location_id: Optional[str] = None
    rainfall_intensity_mm_hr: Optional[float] = Field(default=None, ge=0, le=300)
    duration_minutes: Optional[int] = Field(default=None, ge=10, le=360)
    drainage_scale: Optional[float] = Field(default=None, gt=0, le=3)
    terrain_slope_deg: Optional[float] = Field(default=None, ge=0, le=45)
    elevation_m: Optional[float] = Field(default=None, ge=-500, le=5000)
    catchment_scale: Optional[float] = Field(default=None, gt=0, le=3)
    low_point_scale: Optional[float] = Field(default=None, gt=0, le=3)


class DemoPredictionBatch(BaseModel):
    mode: Literal["demonstration"] = "demonstration"
    banner: str = "DEMONSTRATION DATA - NOT LIVE CONDITIONS"
    scenario_id: str
    scenario_label: str
    rainfall_intensity_mm_hr: float
    duration_minutes: int
    drainage_scale: float
    terrain_slope_deg: float
    elevation_m: Optional[float]
    catchment_scale: float
    low_point_scale: float
    locations: list[LocationWithPrediction]
    technical_note: str


class DemoRouteAnalyzeRequest(DemoPredictionRequest):
    origin: Coordinates
    destination: Coordinates
    origin_label: Optional[str] = None
    destination_label: Optional[str] = None
    request_alternatives: bool = True


class AlertItem(BaseModel):
    id: str
    location_id: str
    location_name: str
    risk_level: RiskLevel
    category: AlertCategory
    description: str
    recommended_action: str
    issued_at: str
    data_quality: DataQuality


class WaterloggingReportCreate(BaseModel):
    location_id: Optional[str] = None
    location_name: str = Field(..., min_length=2, max_length=160)
    coordinates: Optional[Coordinates] = None
    observed_severity: RiskLevel
    description: str = Field(..., min_length=5, max_length=500)

    @field_validator("location_name", "description")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned


class WaterloggingReportRecord(BaseModel):
    id: str
    location_id: Optional[str] = None
    location_name: str
    coordinates: Optional[Coordinates] = None
    observed_severity: RiskLevel
    description: str
    verification_status: Literal["unverified_user_report", "verified_observation"] = (
        "unverified_user_report"
    )
    created_at: str
