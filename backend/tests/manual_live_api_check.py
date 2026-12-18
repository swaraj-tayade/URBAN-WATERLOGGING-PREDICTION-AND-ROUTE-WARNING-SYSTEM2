"""
Manual integration check against real Open-Meteo and (optionally) OpenRouteService APIs.
Run explicitly when online:
    python -m tests.manual_live_api_check
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import get_settings
from app.models.schemas import Coordinates
from app.services.routing_client import OpenRouteServiceClient, RoutingProviderError
from app.services.weather_service import OpenMeteoWeatherService


async def main() -> None:
    settings = get_settings()
    weather_service = OpenMeteoWeatherService(settings)

    print("1. Checking Open-Meteo live forecast for Pune (18.5165, 73.8415)...")
    forecast = await weather_service.get_forecast(18.5165, 73.8415, "Pune Central")
    print(
        f"   OK: {forecast.current_temperature_c}C, {forecast.current_condition}, "
        f"rain={forecast.current_rainfall_mm_hr} mm/hr, hourly_count={len(forecast.hourly)}"
    )

    routing_client = OpenRouteServiceClient(settings)
    if not settings.has_openrouteservice_key:
        print("2. OPENROUTESERVICE_API_KEY is not set; skipping live OpenRouteService test.")
        return

    print("2. Checking OpenRouteService Geocoding & Directions...")
    try:
        places = await routing_client.search_places("Kothrud Pune", limit=2)
        print(f"   Geocoding OK: {len(places)} result(s)")
        routes = await routing_client.get_route_alternatives(
            origin=Coordinates(lat=18.5046, lng=73.8165),
            destination=Coordinates(lat=18.5289, lng=73.8744),
            origin_label="Kothrud",
            destination_label="Pune Station",
        )
        print(f"   Directions OK: {len(routes.routes)} route(s)")
    except RoutingProviderError as exc:
        print(f"   OpenRouteService check failed ({exc.status_code}): {exc}")


if __name__ == "__main__":
    asyncio.run(main())
