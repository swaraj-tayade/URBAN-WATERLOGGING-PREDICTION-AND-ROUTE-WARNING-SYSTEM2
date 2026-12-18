import asyncio
from unittest.mock import AsyncMock, MagicMock, patch
import httpx
import pytest

from app.config import Settings
from app.services.weather_service import OpenMeteoWeatherService, WeatherServiceError


def _mock_open_meteo_payload():
    return {
        "latitude": 18.5165,
        "longitude": 73.8415,
        "current": {
            "time": "2026-12-18T23:00",
            "temperature_2m": 24.5,
            "precipitation": 6.0,
            "rain": 6.0,
            "weather_code": 63,
        },
        "hourly": {
            "time": [
                "2026-12-18T23:00",
                "2026-12-19T00:00",
                "2026-12-19T01:00",
                "2026-12-19T02:00",
            ],
            "temperature_2m": [24.5, 24.0, 23.5, 23.0],
            "precipitation": [6.0, 12.0, 4.0, 1.0],
            "rain": [6.0, 12.0, 4.0, 1.0],
            "precipitation_probability": [80, 90, 65, 30],
            "weather_code": [63, 65, 61, 3],
        },
    }


def test_weather_service_parses_and_caches_response():
    settings = Settings(WEATHER_API_BASE_URL="https://api.open-meteo.com/v1")
    service = OpenMeteoWeatherService(settings)

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = _mock_open_meteo_payload()

    mock_client = AsyncMock()
    mock_client.get.return_value = mock_response
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch("app.services.weather_service.httpx.AsyncClient", return_value=mock_client):
        first = asyncio.run(service.get_forecast(18.5165, 73.8415, "Pune Central"))
        second = asyncio.run(service.get_forecast(18.5165, 73.8415, "Pune Central"))

    assert first.current_temperature_c == 24.5
    assert first.current_rainfall_mm_hr == 6.0
    assert first.next_three_hours_total_mm == 22.0
    assert first.increases_waterlogging_risk is True
    assert first.hourly[1].precipitation_probability == 90
    assert first.cached is False
    assert second.cached is True
    assert mock_client.get.call_count == 1


def test_weather_service_handles_missing_hourly_data():
    settings = Settings()
    service = OpenMeteoWeatherService(settings)

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {"latitude": 18.5, "longitude": 73.8}

    mock_client = AsyncMock()
    mock_client.get.return_value = mock_response
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch("app.services.weather_service.httpx.AsyncClient", return_value=mock_client):
        with pytest.raises(WeatherServiceError) as exc_info:
            asyncio.run(service.get_forecast(18.5165, 73.8415))
    assert exc_info.value.status_code == 502


def test_weather_service_handles_timeout():
    settings = Settings()
    service = OpenMeteoWeatherService(settings)

    mock_client = AsyncMock()
    mock_client.get.side_effect = httpx.TimeoutException("Timed out")
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch("app.services.weather_service.httpx.AsyncClient", return_value=mock_client):
        with pytest.raises(WeatherServiceError) as exc_info:
            asyncio.run(service.get_forecast(18.5165, 73.8415))
    assert exc_info.value.status_code == 504
