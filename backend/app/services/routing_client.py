"""
OpenRouteService (ORS) Directions and Geocoding client.
Kept strictly separate from the JalPath route-risk analysis engine.
"""

from datetime import datetime, timezone
from typing import Any

import httpx

from app.config import Settings
from app.models.schemas import (
    Coordinates,
    GeocodingSearchResult,
    RouteAlternativeRaw,
    RouteAlternativesResponse,
)

ORS_DIRECTIONS_URL = (
    "https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson"
)
ORS_GEOCODE_URL = "https://api.heigit.org/pelias/v1/search"

# Pune urban focus for bounded geocoding searches
PUNE_FOCUS_LAT = 18.5204
PUNE_FOCUS_LNG = 73.8567
PUNE_SEARCH_RADIUS_KM = 35


class RoutingProviderError(Exception):
    """Raised when OpenRouteService cannot fulfil a routing or geocoding request."""

    def __init__(self, message: str, status_code: int = 502, code: str = "ROUTING_PROVIDER_ERROR"):
        super().__init__(message)
        self.status_code = status_code
        self.code = code


class OpenRouteServiceClient:
    """Async client for OpenRouteService Directions v2 and Pelias Geocoding."""

    def __init__(self, settings: Settings):
        self._settings = settings

    def _require_api_key(self) -> str:
        key = self._settings.openrouteservice_api_key.strip()
        if not key:
            raise RoutingProviderError(
                "OpenRouteService API key is not configured on the backend. "
                "Set OPENROUTESERVICE_API_KEY in .env to enable live routing and place search.",
                status_code=503,
                code="ROUTING_API_KEY_MISSING",
            )
        return key

    async def search_places(self, query: str, limit: int = 6) -> list[GeocodingSearchResult]:
        clean_query = query.strip()
        if len(clean_query) < 2:
            return []

        api_key = self._require_api_key()
        params = {
            "text": clean_query,
            "focus.point.lat": PUNE_FOCUS_LAT,
            "focus.point.lon": PUNE_FOCUS_LNG,
            "boundary.circle.lat": PUNE_FOCUS_LAT,
            "boundary.circle.lon": PUNE_FOCUS_LNG,
            "boundary.circle.radius": PUNE_SEARCH_RADIUS_KM,
            "boundary.country": "IND",
            "size": min(max(limit, 1), 10),
        }

        try:
            async with httpx.AsyncClient(
                timeout=self._settings.external_api_timeout_seconds
            ) as client:
                response = await client.get(
                    ORS_GEOCODE_URL,
                    params=params,
                    headers={"Authorization": api_key},
                )
        except httpx.TimeoutException as exc:
            raise RoutingProviderError(
                "Place search timed out while contacting OpenRouteService.",
                status_code=504,
                code="GEOCODING_TIMEOUT",
            ) from exc
        except httpx.RequestError as exc:
            raise RoutingProviderError(
                f"Unable to reach OpenRouteService geocoding: {exc}",
                status_code=502,
                code="GEOCODING_NETWORK_ERROR",
            ) from exc

        self._handle_ors_http_errors(response, context="geocoding")

        try:
            payload = response.json()
        except ValueError as exc:
            raise RoutingProviderError(
                "OpenRouteService geocoding returned invalid JSON.",
                status_code=502,
                code="GEOCODING_PARSE_ERROR",
            ) from exc

        features = payload.get("features") or []
        results: list[GeocodingSearchResult] = []
        for idx, feature in enumerate(features):
            geometry = feature.get("geometry") or {}
            coords = geometry.get("coordinates") or []
            props = feature.get("properties") or {}
            if len(coords) < 2:
                continue

            lng, lat = float(coords[0]), float(coords[1])
            label = str(props.get("label") or props.get("name") or clean_query)
            area = str(
                props.get("locality")
                or props.get("neighbourhood")
                or props.get("county")
                or "Pune"
            )
            place_id = str(props.get("id") or f"ors-{idx}")

            results.append(
                GeocodingSearchResult(
                    id=place_id,
                    label=label,
                    area=area,
                    coordinates=Coordinates(lat=lat, lng=lng),
                    source="openrouteservice",
                )
            )

        return results

    async def get_route_alternatives(
        self,
        origin: Coordinates,
        destination: Coordinates,
        origin_label: str = "Origin",
        destination_label: str = "Destination",
        request_alternatives: bool = True,
    ) -> RouteAlternativesResponse:
        api_key = self._require_api_key()

        base_body: dict[str, Any] = {
            "coordinates": [
                [origin.lng, origin.lat],
                [destination.lng, destination.lat],
            ],
            "instructions": True,
            "units": "km",
        }

        if request_alternatives:
            body_with_alt = {
                **base_body,
                "alternative_routes": {
                    "target_count": 3,
                    "weight_factor": 1.4,
                    "share_factor": 0.6,
                },
            }
            response, fallback_note = await self._post_directions(
                api_key=api_key,
                primary_body=body_with_alt,
                fallback_body=base_body,
            )
        else:
            response, fallback_note = await self._post_directions(
                api_key=api_key,
                primary_body=base_body,
                fallback_body=None,
            )

        try:
            payload = response.json()
        except ValueError as exc:
            raise RoutingProviderError(
                "OpenRouteService directions returned invalid JSON.",
                status_code=502,
                code="ROUTING_PARSE_ERROR",
            ) from exc

        routes = self._parse_geojson_routes(payload)
        if not routes:
            raise RoutingProviderError(
                "No drivable route was returned between the selected coordinates.",
                status_code=404,
                code="NO_ROUTE_FOUND",
            )

        note = fallback_note
        if request_alternatives and len(routes) == 1 and not note:
            note = "OpenRouteService returned only 1 route for this trip."

        return RouteAlternativesResponse(
            origin_label=origin_label,
            destination_label=destination_label,
            routes=routes,
            note=note,
            generated_at=datetime.now(timezone.utc).isoformat(),
        )

    async def _post_directions(
        self,
        api_key: str,
        primary_body: dict[str, Any],
        fallback_body: dict[str, Any] | None,
    ) -> tuple[httpx.Response, str | None]:
        headers = {
            "Authorization": api_key,
            "Content-Type": "application/json",
        }
        note: str | None = None

        try:
            async with httpx.AsyncClient(
                timeout=self._settings.external_api_timeout_seconds
            ) as client:
                response = await client.post(
                    ORS_DIRECTIONS_URL, json=primary_body, headers=headers
                )
                # ORS may reject alternative_routes for certain distances; retry single-route cleanly
                if response.status_code == 400 and fallback_body is not None:
                    response = await client.post(
                        ORS_DIRECTIONS_URL, json=fallback_body, headers=headers
                    )
                    note = (
                        "Alternative routes were not supported by the routing provider for this "
                        "trip distance; showing the primary route only."
                    )
        except httpx.TimeoutException as exc:
            raise RoutingProviderError(
                "Route request timed out while contacting OpenRouteService.",
                status_code=504,
                code="ROUTING_TIMEOUT",
            ) from exc
        except httpx.RequestError as exc:
            raise RoutingProviderError(
                f"Unable to reach OpenRouteService directions API: {exc}",
                status_code=502,
                code="ROUTING_NETWORK_ERROR",
            ) from exc

        self._handle_ors_http_errors(response, context="routing")
        return response, note

    @staticmethod
    def _handle_ors_http_errors(response: httpx.Response, context: str) -> None:
        if response.status_code in (401, 403):
            raise RoutingProviderError(
                "OpenRouteService rejected the API key. Check OPENROUTESERVICE_API_KEY.",
                status_code=503,
                code="ROUTING_API_KEY_INVALID",
            )
        if response.status_code == 429:
            raise RoutingProviderError(
                "OpenRouteService rate limit reached. Please wait a moment and try again.",
                status_code=429,
                code="ROUTING_RATE_LIMIT",
            )
        if response.status_code >= 400:
            detail = ""
            try:
                err_json = response.json()
                detail = str(
                    err_json.get("error", {}).get("message")
                    or err_json.get("error")
                    or ""
                )
            except ValueError:
                detail = response.text[:200]
            raise RoutingProviderError(
                f"OpenRouteService {context} error ({response.status_code}): {detail}".strip(),
                status_code=502 if response.status_code >= 500 else 400,
                code="ROUTING_PROVIDER_ERROR",
            )

    @staticmethod
    def _parse_geojson_routes(payload: dict[str, Any]) -> list[RouteAlternativeRaw]:
        features = payload.get("features") or []
        routes: list[RouteAlternativeRaw] = []

        for idx, feature in enumerate(features):
            geometry = feature.get("geometry") or {}
            raw_coords = geometry.get("coordinates") or []
            if len(raw_coords) < 2:
                continue

            # Convert GeoJSON [lng, lat] to Leaflet [lat, lng]
            path_lat_lng: list[tuple[float, float]] = [
                (float(pt[1]), float(pt[0])) for pt in raw_coords if len(pt) >= 2
            ]
            if len(path_lat_lng) < 2:
                continue

            props = feature.get("properties") or {}
            summary_obj = props.get("summary") or {}

            # ORS with units="km" returns distance in km; duration is always in seconds
            distance_km = round(float(summary_obj.get("distance", 0.0)), 2)
            duration_seconds = float(summary_obj.get("duration", 0.0))
            duration_minutes = round(duration_seconds / 60.0, 1)

            segments = props.get("segments") or []
            instructions: list[str] = []
            road_names: list[str] = []
            for seg in segments:
                for step in seg.get("steps") or []:
                    inst = step.get("instruction")
                    if inst:
                        instructions.append(str(inst))
                    name = step.get("name")
                    if name and name != "-" and name not in road_names:
                        road_names.append(str(name))

            via_names = " → ".join(road_names[:4]) if road_names else f"Route option {idx + 1}"

            routes.append(
                RouteAlternativeRaw(
                    route_id=f"ors-route-{idx + 1}",
                    summary=via_names,
                    distance_km=distance_km,
                    duration_minutes=duration_minutes,
                    path_coordinates=path_lat_lng,
                    instructions=instructions,
                )
            )

        return routes
