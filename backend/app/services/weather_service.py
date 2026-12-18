"""Open-Meteo weather forecast integration with TTL caching and strict error handling."""

from dataclasses import dataclass
from datetime import datetime, timezone
import time
from typing import Any, Optional

import httpx

from app.config import Settings
from app.models.schemas import HourlyForecastPoint, WeatherForecastResponse


class WeatherServiceError(Exception):
    """Raised when Open-Meteo weather data cannot be fetched or parsed."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


WMO_WEATHER_LABELS: dict[int, str] = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    56: "Freezing drizzle",
    57: "Dense freezing drizzle",
    61: "Light rain",
    63: "Moderate rain",
    65: "Heavy rain",
    66: "Light freezing rain",
    67: "Heavy freezing rain",
    71: "Light snow",
    73: "Moderate snow",
    75: "Heavy snow",
    80: "Light rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail",
}


def classify_rainfall_intensity(mm_per_hr: Optional[float]) -> str:
    if mm_per_hr is None:
        return "Unavailable"
    if mm_per_hr <= 0.0:
        return "None"
    if mm_per_hr < 2.5:
        return "Light"
    if mm_per_hr < 10.0:
        return "Moderate"
    return "Heavy"


def describe_weather_code(code: Optional[int]) -> str:
    if code is None:
        return "Weather data unavailable"
    return WMO_WEATHER_LABELS.get(code, f"Weather code {code}")


@dataclass
class _CacheEntry:
    expires_at: float
    payload: WeatherForecastResponse


class OpenMeteoWeatherService:
    """Async client for Open-Meteo hourly & current rainfall forecasts."""

    def __init__(self, settings: Settings):
        self._settings = settings
        self._cache: dict[tuple[float, float, str], _CacheEntry] = {}

    def clear_cache(self) -> None:
        self._cache.clear()

    async def get_forecast(
        self,
        latitude: float,
        longitude: float,
        area_label: str = "Pune Central & Inner Suburbs",
        city: str = "Pune",
    ) -> WeatherForecastResponse:
        cache_key = (round(latitude, 3), round(longitude, 3), area_label)
        now = time.monotonic()
        cached = self._cache.get(cache_key)
        if cached and cached.expires_at > now:
            return cached.payload.model_copy(update={"cached": True})

        url = f"{self._settings.weather_api_base_url}/forecast"
        params = {
            "latitude": latitude,
            "longitude": longitude,
            "hourly": "precipitation,rain,precipitation_probability,weather_code,temperature_2m",
            "current": "temperature_2m,precipitation,rain,weather_code",
            "timezone": "Asia/Kolkata",
            "forecast_days": 2,
        }

        try:
            async with httpx.AsyncClient(
                timeout=self._settings.external_api_timeout_seconds
            ) as client:
                response = await client.get(url, params=params)
        except httpx.TimeoutException as exc:
            raise WeatherServiceError(
                "Weather forecast request timed out while contacting Open-Meteo.", status_code=504
            ) from exc
        except httpx.RequestError as exc:
            raise WeatherServiceError(
                f"Unable to connect to Open-Meteo weather service: {exc}", status_code=502
            ) from exc

        if response.status_code == 429:
            raise WeatherServiceError(
                "Open-Meteo rate limit reached. Please retry shortly.", status_code=429
            )
        if response.status_code >= 400:
            raise WeatherServiceError(
                f"Open-Meteo returned HTTP {response.status_code}.", status_code=502
            )

        try:
            raw = response.json()
        except ValueError as exc:
            raise WeatherServiceError(
                "Open-Meteo returned an invalid JSON response.", status_code=502
            ) from exc

        parsed = self._parse_open_meteo_payload(
            raw=raw,
            latitude=latitude,
            longitude=longitude,
            area_label=area_label,
            city=city,
        )

        self._cache[cache_key] = _CacheEntry(
            expires_at=now + self._settings.weather_cache_ttl_seconds,
            payload=parsed,
        )
        return parsed

    def _parse_open_meteo_payload(
        self,
        raw: dict[str, Any],
        latitude: float,
        longitude: float,
        area_label: str,
        city: str,
    ) -> WeatherForecastResponse:
        hourly_raw = raw.get("hourly")
        if not isinstance(hourly_raw, dict):
            raise WeatherServiceError(
                "Open-Meteo response is missing hourly forecast data.", status_code=502
            )

        times = hourly_raw.get("time") or []
        precip = hourly_raw.get("precipitation") or []
        rain = hourly_raw.get("rain") or []
        probs = hourly_raw.get("precipitation_probability") or []
        codes = hourly_raw.get("weather_code") or []
        temps = hourly_raw.get("temperature_2m") or []

        if not times:
            raise WeatherServiceError(
                "Open-Meteo returned no hourly time entries.", status_code=502
            )

        current_raw = raw.get("current") or {}
        current_time_str = current_raw.get("time")

        start_idx = 0
        if isinstance(current_time_str, str) and len(current_time_str) >= 13:
            current_hour_prefix = current_time_str[:13]
            for idx, t in enumerate(times):
                if isinstance(t, str) and t.startswith(current_hour_prefix):
                    start_idx = idx
                    break

        hourly_points: list[HourlyForecastPoint] = []
        end_idx = min(len(times), start_idx + 12)
        for idx in range(start_idx, end_idx):
            ts = str(times[idx])
            time_label = ts[11:16] if len(ts) >= 16 else ts
            p_val = self._safe_float(precip, idx)
            r_val = self._safe_float(rain, idx)
            effective_rain = r_val if r_val is not None else p_val
            prob_val = self._safe_int(probs, idx)
            code_val = self._safe_int(codes, idx)
            temp_val = self._safe_float(temps, idx)

            hourly_points.append(
                HourlyForecastPoint(
                    timestamp=ts,
                    time_label=time_label,
                    temperature_c=temp_val,
                    precipitation_mm=p_val,
                    rain_mm=r_val,
                    precipitation_probability=prob_val,
                    weather_code=code_val,
                    condition=describe_weather_code(code_val),
                    intensity_label=classify_rainfall_intensity(effective_rain),
                )
            )

        if not hourly_points:
            raise WeatherServiceError(
                "Could not extract upcoming hourly forecast points.", status_code=502
            )

        cur_temp = self._safe_scalar_float(current_raw.get("temperature_2m"))
        cur_rain = self._safe_scalar_float(current_raw.get("rain"))
        if cur_rain is None:
            cur_rain = self._safe_scalar_float(current_raw.get("precipitation"))
        cur_code = self._safe_scalar_int(current_raw.get("weather_code"))

        if cur_temp is None:
            cur_temp = hourly_points[0].temperature_c
        if cur_code is None:
            cur_code = hourly_points[0].weather_code

        next_3_vals = [
            p.rain_mm if p.rain_mm is not None else p.precipitation_mm
            for p in hourly_points[:3]
        ]
        next_6_vals = [
            p.rain_mm if p.rain_mm is not None else p.precipitation_mm
            for p in hourly_points[:6]
        ]

        next_3h_total = (
            round(sum(v for v in next_3_vals if v is not None), 2)
            if any(v is not None for v in next_3_vals)
            else None
        )
        next_6h_total = (
            round(sum(v for v in next_6_vals if v is not None), 2)
            if any(v is not None for v in next_6_vals)
            else None
        )

        peak_upcoming = max(
            (v for v in next_6_vals if v is not None),
            default=0.0,
        )
        increases_risk = peak_upcoming >= 5.0 or (next_3h_total is not None and next_3h_total >= 10.0)

        if increases_risk:
            advisory = (
                "Upcoming rainfall spells may raise runoff at low-lying monitored locations. "
                "Check route risk before travelling."
            )
        elif cur_rain is not None and cur_rain > 0:
            advisory = "Light rain forecast; standard wet-road caution advised near low spots."
        else:
            advisory = "No significant rainfall forecast in the next few hours."

        return WeatherForecastResponse(
            city=city,
            area_label=area_label,
            latitude=latitude,
            longitude=longitude,
            current_temperature_c=cur_temp,
            current_condition=describe_weather_code(cur_code),
            current_rainfall_mm_hr=cur_rain,
            current_intensity=classify_rainfall_intensity(cur_rain),
            next_three_hours_total_mm=next_3h_total,
            next_six_hours_total_mm=next_6h_total,
            increases_waterlogging_risk=increases_risk,
            commuter_advisory=advisory,
            hourly=hourly_points,
            last_updated=datetime.now(timezone.utc).isoformat(),
            cached=False,
        )

    @staticmethod
    def _safe_float(arr: list[Any], idx: int) -> Optional[float]:
        if idx >= len(arr) or arr[idx] is None:
            return None
        try:
            return float(arr[idx])
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _safe_int(arr: list[Any], idx: int) -> Optional[int]:
        if idx >= len(arr) or arr[idx] is None:
            return None
        try:
            return int(arr[idx])
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _safe_scalar_float(val: Any) -> Optional[float]:
        if val is None:
            return None
        try:
            return float(val)
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _safe_scalar_int(val: Any) -> Optional[int]:
        if val is None:
            return None
        try:
            return int(val)
        except (TypeError, ValueError):
            return None
