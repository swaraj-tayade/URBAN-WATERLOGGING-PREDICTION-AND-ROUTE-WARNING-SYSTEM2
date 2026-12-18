import asyncio
from unittest.mock import AsyncMock, MagicMock, patch
import pytest

from app.config import Settings
from app.models.schemas import Coordinates, PredictionResult, RouteAlternativeRaw
from app.services.route_risk_engine import analyze_routes_against_predictions
from app.services.routing_client import OpenRouteServiceClient, RoutingProviderError


def _make_prediction(loc_id: str, name: str, lat: float, lng: float, risk: str) -> PredictionResult:
    return PredictionResult(
        location_id=loc_id,
        location_name=name,
        area="Pune",
        road_segment="Test Segment",
        coordinates=Coordinates(lat=lat, lng=lng),
        status="available",
        risk_level=risk,  # type: ignore[arg-type]
        predicted_depth_cm=35.0 if risk == "high" else 2.0,
        forecast_period="Next 3 hours",
        rainfall_input_mm_hr=20.0,
        precipitation_probability=80,
        drainage_capacity_status="exceeded" if risk == "high" else "within_capacity",
        confidence="low",
        data_quality="demonstration",
        verification_status="unverified_example",
        road_condition="Test",
        recommended_action="Test",
        assumptions=[],
        last_updated="2026-12-18T18:00:00+00:00",
    )


def test_ors_missing_api_key_raises_503():
    settings = Settings(OPENROUTESERVICE_API_KEY="")
    client = OpenRouteServiceClient(settings)

    with pytest.raises(RoutingProviderError) as exc_info:
        asyncio.run(
            client.get_route_alternatives(
                Coordinates(lat=18.5046, lng=73.8165),
                Coordinates(lat=18.5289, lng=73.8744),
            )
        )
    assert exc_info.value.status_code == 503
    assert exc_info.value.code == "ROUTING_API_KEY_MISSING"


def test_ors_parses_single_route_without_fabricating_alternatives():
    settings = Settings(OPENROUTESERVICE_API_KEY="test-key")
    client = OpenRouteServiceClient(settings)

    ors_geojson = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [73.8165, 18.5046],
                        [73.8415, 18.5196],
                        [73.8744, 18.5289],
                    ],
                },
                "properties": {
                    "summary": {"distance": 9.2, "duration": 1680},
                    "segments": [
                        {
                            "steps": [
                                {"instruction": "Head northeast on Karve Road", "name": "Karve Road"},
                                {"instruction": "Continue onto JM Road", "name": "JM Road"},
                            ]
                        }
                    ],
                },
            }
        ],
    }

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = ors_geojson

    mock_http = AsyncMock()
    mock_http.post.return_value = mock_response
    mock_http.__aenter__.return_value = mock_http
    mock_http.__aexit__.return_value = None

    with patch("app.services.routing_client.httpx.AsyncClient", return_value=mock_http):
        res = asyncio.run(
            client.get_route_alternatives(
                Coordinates(lat=18.5046, lng=73.8165),
                Coordinates(lat=18.5289, lng=73.8744),
                "Kothrud",
                "Pune Station",
            )
        )

    assert len(res.routes) == 1
    assert res.routes[0].distance_km == 9.2
    assert res.routes[0].duration_minutes == 28.0
    assert res.routes[0].path_coordinates[0] == (18.5046, 73.8165)
    assert res.note is not None


def test_route_risk_engine_prefers_lower_risk_over_faster_high_risk_route():
    settings = Settings(ROUTE_PROXIMITY_METERS=250.0)
    predictions = [
        _make_prediction("shivajinagar", "Shivajinagar Underpass", 18.5306, 73.8482, "high"),
        _make_prediction("jm-road", "JM Road", 18.5196, 73.8415, "low"),
    ]

    fast_risky = RouteAlternativeRaw(
        route_id="fast-risky",
        summary="Via Shivajinagar Underpass",
        distance_km=7.5,
        duration_minutes=20.0,
        path_coordinates=[
            (18.5046, 73.8165),
            (18.5306, 73.8482),
            (18.5289, 73.8744),
        ],
    )
    safer_balanced = RouteAlternativeRaw(
        route_id="safer-balanced",
        summary="Via JM Road",
        distance_km=8.9,
        duration_minutes=26.0,
        path_coordinates=[
            (18.5046, 73.8165),
            (18.5196, 73.8415),
            (18.5289, 73.8744),
        ],
    )

    analyzed = analyze_routes_against_predictions(
        origin_label="Kothrud",
        destination_label="Pune Station",
        raw_routes=[fast_risky, safer_balanced],
        predictions=predictions,
        settings=settings,
    )

    assert analyzed.recommended_route_id == "safer-balanced"
    assert analyzed.routes[0].id == "safer-balanced"
    assert analyzed.routes[0].is_recommended is True
    assert analyzed.routes[0].overall_risk == "low"
    assert analyzed.routes[1].id == "fast-risky"
    assert analyzed.routes[1].overall_risk == "high"
    assert analyzed.routes[1].high_risk_count == 1
    assert analyzed.routes[1].warning_message is not None
