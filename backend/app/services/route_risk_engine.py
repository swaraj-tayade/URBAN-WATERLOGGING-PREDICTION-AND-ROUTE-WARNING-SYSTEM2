"""
Route-Risk Analysis Engine.

Evaluates actual route geometries returned by OpenRouteService against
latest monitored-location waterlogging predictions.
"""

from datetime import datetime, timezone
import math

from app.config import Settings
from app.models.schemas import (
    AnalyzedRoute,
    PredictionResult,
    RiskLevel,
    RouteAlternativeRaw,
    RouteAnalyzeResponse,
)

# Risk scoring weights used to recommend a balanced route among evaluated alternatives.
# High-risk monitored crossings carry a strong penalty so faster risky routes are not
# automatically recommended over lower-risk alternatives.
ROUTE_RISK_PENALTY: dict[RiskLevel, float] = {
    "low": 0.0,
    "medium": 20.0,
    "high": 75.0,
}

METERS_PER_DEG_LAT = 111_132.92


def _point_to_segment_distance_meters(
    point_lat: float,
    point_lng: float,
    a_lat: float,
    a_lng: float,
    b_lat: float,
    b_lng: float,
) -> float:
    """
    Minimum distance (meters) from a point to line segment AB using local equirectangular
    projection around Pune (~18.52°N). Accurate to <0.5% over urban distances.
    """
    ref_lat_rad = math.radians((a_lat + b_lat + point_lat) / 3.0)
    meters_per_deg_lng = 111_412.84 * math.cos(ref_lat_rad)

    ax = (a_lng - point_lng) * meters_per_deg_lng
    ay = (a_lat - point_lat) * METERS_PER_DEG_LAT
    bx = (b_lng - point_lng) * meters_per_deg_lng
    by = (b_lat - point_lat) * METERS_PER_DEG_LAT

    dx = bx - ax
    dy = by - ay
    seg_len_sq = dx * dx + dy * dy

    if seg_len_sq == 0.0:
        return math.hypot(ax, ay)

    # Projection scalar t clamped to [0, 1] for segment endpoints
    t = max(0.0, min(1.0, -(ax * dx + ay * dy) / seg_len_sq))
    proj_x = ax + t * dx
    proj_y = ay + t * dy
    return math.hypot(proj_x, proj_y)


def route_distance_to_point_meters(
    path: list[tuple[float, float]],
    lat: float,
    lng: float,
) -> float:
    """Minimum distance in meters from any segment of a polyline to (lat, lng)."""
    if not path:
        return float("inf")
    if len(path) == 1:
        return _point_to_segment_distance_meters(
            lat, lng, path[0][0], path[0][1], path[0][0], path[0][1]
        )

    min_dist = float("inf")
    for idx in range(len(path) - 1):
        a_lat, a_lng = path[idx]
        b_lat, b_lng = path[idx + 1]
        dist = _point_to_segment_distance_meters(lat, lng, a_lat, a_lng, b_lat, b_lng)
        if dist < min_dist:
            min_dist = dist
    return min_dist


def analyze_routes_against_predictions(
    origin_label: str,
    destination_label: str,
    raw_routes: list[RouteAlternativeRaw],
    predictions: list[PredictionResult],
    settings: Settings,
    provider_note: str | None = None,
) -> RouteAnalyzeResponse:
    """Match every route geometry to monitored locations and rank evaluated alternatives."""
    proximity_m = settings.route_proximity_meters
    evaluated: list[tuple[float, AnalyzedRoute]] = []

    for idx, raw in enumerate(raw_routes):
        encountered: list[PredictionResult] = []
        for pred in predictions:
            dist_m = route_distance_to_point_meters(
                raw.path_coordinates,
                pred.coordinates.lat,
                pred.coordinates.lng,
            )
            if dist_m <= proximity_m:
                encountered.append(pred)

        high_count = sum(1 for p in encountered if p.risk_level == "high")
        medium_count = sum(1 for p in encountered if p.risk_level == "medium")
        unavailable_count = sum(1 for p in encountered if p.status == "unavailable")

        if high_count > 0:
            overall_risk: RiskLevel = "high"
        elif medium_count > 0:
            overall_risk = "medium"
        else:
            overall_risk = "low"

        warning_msg: str | None = None
        if high_count > 0:
            high_names = ", ".join(p.location_name for p in encountered if p.risk_level == "high")
            warning_msg = (
                f"Passes within {int(proximity_m)} m of high-risk monitored location(s): "
                f"{high_names}. Avoid if possible."
            )
        elif unavailable_count > 0:
            warning_msg = (
                "Prediction data is unavailable for a monitored location along this route."
            )

        score = (
            ROUTE_RISK_PENALTY[overall_risk]
            + high_count * 45.0
            + medium_count * 12.0
            + raw.duration_minutes * 0.8
            + raw.distance_km * 1.0
        )

        evaluated.append(
            (
                score,
                AnalyzedRoute(
                    id=raw.route_id,
                    title=raw.summary or f"Route {idx + 1}",
                    is_recommended=False,
                    via_summary=raw.summary,
                    estimated_minutes=raw.duration_minutes,
                    distance_km=raw.distance_km,
                    overall_risk=overall_risk,
                    high_risk_count=high_count,
                    medium_risk_count=medium_count,
                    monitored_locations_near_route=len(encountered),
                    encountered_location_ids=[p.location_id for p in encountered],
                    encountered_locations=encountered,
                    recommendation_reason="",
                    warning_message=warning_msg,
                    path_coordinates=raw.path_coordinates,
                    instructions=raw.instructions,
                ),
            )
        )

    evaluated.sort(key=lambda pair: pair[0])
    recommended_id = evaluated[0][1].id if evaluated else ""
    total_routes = len(evaluated)

    final_routes: list[AnalyzedRoute] = []
    for _, route in evaluated:
        is_rec = route.id == recommended_id
        if total_routes == 1:
            reason = (
                "Only one route was returned by the routing provider; "
                f"{route.high_risk_count} monitored high-risk location(s) along this path."
            )
        elif is_rec and route.high_risk_count == 0:
            reason = (
                "Lower predicted risk among the routes evaluated, balancing travel time "
                "without passing high-risk monitored locations."
            )
        elif is_rec:
            reason = (
                "Best available balance among evaluated routes, though monitored risk spots remain."
            )
        elif route.high_risk_count > 0:
            reason = (
                f"Passes near {route.high_risk_count} high-risk monitored "
                f"{'location' if route.high_risk_count == 1 else 'locations'}."
            )
        else:
            reason = (
                "Alternative route with longer estimated travel time or distance."
            )

        final_routes.append(
            route.model_copy(
                update={
                    "is_recommended": is_rec,
                    "recommendation_reason": reason,
                }
            )
        )

    return RouteAnalyzeResponse(
        origin_label=origin_label,
        destination_label=destination_label,
        routes=final_routes,
        recommended_route_id=recommended_id,
        coverage_notice=(
            f"Only {len(predictions)} selected Pune locations are monitored. "
            "Lower predicted risk among evaluated routes does not guarantee dry unmonitored streets."
        ),
        provider_note=provider_note,
        generated_at=datetime.now(timezone.utc).isoformat(),
    )
