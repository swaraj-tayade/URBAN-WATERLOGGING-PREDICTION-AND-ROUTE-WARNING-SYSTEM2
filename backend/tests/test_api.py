from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
from fastapi.testclient import TestClient

from app.config import Settings
from app.data.store import LocalDevelopmentStore
from app.main import create_app


def _mock_open_meteo_json():
    return {
        "latitude": 18.5165,
        "longitude": 73.8415,
        "current": {
            "time": "2026-12-18T23:00",
            "temperature_2m": 24.0,
            "precipitation": 28.0,
            "rain": 28.0,
            "weather_code": 65,
        },
        "hourly": {
            "time": [
                "2026-12-18T23:00",
                "2026-12-19T00:00",
                "2026-12-19T01:00",
            ],
            "temperature_2m": [24.0, 23.5, 23.0],
            "precipitation": [28.0, 22.0, 12.0],
            "rain": [28.0, 22.0, 12.0],
            "precipitation_probability": [90, 85, 70],
            "weather_code": [65, 63, 61],
        },
    }


def _mock_ors_directions_json():
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [73.8165, 18.5046],
                        [73.8482, 18.5306],  # passes Shivajinagar Underpass
                        [73.8744, 18.5289],
                    ],
                },
                "properties": {
                    "summary": {"distance": 8.4, "duration": 1500},
                    "segments": [{"steps": [{"instruction": "Drive east", "name": "Karve Rd"}]}],
                },
            },
            {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [73.8165, 18.5046],
                        [73.8415, 18.5196],  # passes JM Road
                        [73.8744, 18.5289],
                    ],
                },
                "properties": {
                    "summary": {"distance": 9.3, "duration": 1740},
                    "segments": [{"steps": [{"instruction": "Via JM Road", "name": "JM Rd"}]}],
                },
            },
        ],
    }


def _mock_ors_geocode_json():
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [73.8165, 18.5046]},
                "properties": {
                    "id": "kothrud-1",
                    "label": "Kothrud, Pune, Maharashtra, India",
                    "locality": "Kothrud",
                },
            }
        ],
    }


def _build_test_client(tmp_path: Path, ors_key: str = "test-ors-key") -> TestClient:
    settings = Settings(
        ENVIRONMENT="development",
        OPENROUTESERVICE_API_KEY=ors_key,
        FRONTEND_URL="http://localhost:5173",
    )
    app = create_app(settings)
    client = TestClient(app)
    client.__enter__()
    app.state.store = LocalDevelopmentStore(db_path=tmp_path / "test_jalpath.db")
    return client


def test_health_and_locations_and_predictions_flow(tmp_path: Path):
    client = _build_test_client(tmp_path)

    weather_resp = MagicMock()
    weather_resp.status_code = 200
    weather_resp.json.return_value = _mock_open_meteo_json()

    mock_http = AsyncMock()
    mock_http.get.return_value = weather_resp
    mock_http.__aenter__.return_value = mock_http
    mock_http.__aexit__.return_value = None

    with patch("app.services.weather_service.httpx.AsyncClient", return_value=mock_http):
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"
        assert health.json()["monitored_locations_count"] == 5

        weather = client.get("/api/weather/forecast")
        assert weather.status_code == 200
        assert weather.json()["source"] == "open-meteo"

        locs = client.get("/api/locations")
        assert locs.status_code == 200
        assert len(locs.json()) == 5

        one_loc = client.get("/api/locations/shivajinagar-underpass")
        assert one_loc.status_code == 200
        assert one_loc.json()["prediction"]["status"] == "available"

        missing_loc = client.get("/api/locations/nonexistent")
        assert missing_loc.status_code == 404

        run_res = client.post("/api/predictions/run")
        assert run_res.status_code == 200
        assert len(run_res.json()) == 5

    client.__exit__(None, None, None)


def test_geocoding_routes_analyze_and_reports(tmp_path: Path):
    client = _build_test_client(tmp_path, ors_key="test-ors-key")

    weather_resp = MagicMock()
    weather_resp.status_code = 200
    weather_resp.json.return_value = _mock_open_meteo_json()

    geo_resp = MagicMock()
    geo_resp.status_code = 200
    geo_resp.json.return_value = _mock_ors_geocode_json()

    dir_resp = MagicMock()
    dir_resp.status_code = 200
    dir_resp.json.return_value = _mock_ors_directions_json()

    async def _smart_get(url: str, *args, **kwargs):
        if "open-meteo" in url:
            return weather_resp
        return geo_resp

    mock_http = AsyncMock()
    mock_http.get.side_effect = _smart_get
    mock_http.post.return_value = dir_resp
    mock_http.__aenter__.return_value = mock_http
    mock_http.__aexit__.return_value = None

    with patch("httpx.AsyncClient", return_value=mock_http):
        geo = client.get("/api/geocoding/search", params={"q": "Kothrud"})
        assert geo.status_code == 200
        assert geo.json()[0]["label"] == "Kothrud, Pune, Maharashtra, India"

        analyzed = client.post(
            "/api/routes/analyze",
            json={
                "origin": {"lat": 18.5046, "lng": 73.8165},
                "destination": {"lat": 18.5289, "lng": 73.8744},
                "origin_label": "Kothrud",
                "destination_label": "Pune Station",
            },
        )
        assert analyzed.status_code == 200
        data = analyzed.json()
        assert len(data["routes"]) == 2
        assert data["recommended_route_id"] == "ors-route-2"

        # Invalid same origin & destination
        bad_route = client.post(
            "/api/routes/analyze",
            json={
                "origin": {"lat": 18.5046, "lng": 73.8165},
                "destination": {"lat": 18.5046, "lng": 73.8165},
            },
        )
        assert bad_route.status_code == 400

        # Submit unverified user waterlogging report
        rep = client.post(
            "/api/reports",
            json={
                "location_id": "swargate-junction",
                "location_name": "Swargate Junction",
                "observed_severity": "high",
                "description": "Ankle-deep water near slip road.",
            },
        )
        assert rep.status_code == 201
        assert rep.json()["verification_status"] == "unverified_user_report"

        alerts = client.get("/api/alerts")
        assert alerts.status_code == 200
        categories = {item["category"] for item in alerts.json()}
        assert "forecast_prediction" in categories
        assert "user_report" in categories

    client.__exit__(None, None, None)
