import type {
  Coordinates,
  LocationSuggestion,
  RiskLevel,
  RouteOption,
  RoutePlanResult,
  ServiceResult,
} from '../types/jalpath';
import { apiRequest, hasConfiguredLiveBackend, isDemonstrationMode } from './apiClient';
import {
  buildSampleRoutePlan,
  PUNE_LANDMARKS,
  SAMPLE_MONITORED_LOCATIONS,
} from './mockData';

interface BackendGeocodingResult {
  id: string;
  label: string;
  area: string;
  coordinates: Coordinates;
  source: 'openrouteservice' | 'pune_directory';
}

interface BackendAnalyzedRoute {
  id: string;
  title: string;
  is_recommended: boolean;
  via_summary: string;
  estimated_minutes: number;
  distance_km: number;
  overall_risk: RiskLevel;
  high_risk_count: number;
  monitored_locations_near_route: number;
  encountered_location_ids: string[];
  recommendation_reason: string;
  warning_message: string | null;
  path_coordinates: [number, number][];
}

interface BackendRouteAnalyzeResponse {
  origin_label: string;
  destination_label: string;
  routes: BackendAnalyzedRoute[];
  recommended_route_id: string;
  coverage_notice: string;
  provider_note: string | null;
  generated_at: string;
}

function findLocalLandmarkCoordinates(query: string): Coordinates | null {
  const lower = query.trim().toLowerCase();
  const match = PUNE_LANDMARKS.find(
    (item) =>
      item.name.toLowerCase() === lower ||
      item.area.toLowerCase() === lower ||
      lower.includes(item.area.toLowerCase()),
  );
  if (match) return match.coordinates;

  const monitored = SAMPLE_MONITORED_LOCATIONS.find(
    (loc) => loc.name.toLowerCase() === lower || loc.area.toLowerCase() === lower,
  );
  return monitored ? monitored.coordinates : null;
}

export const routingService = {
  async searchLocationSuggestions(query: string): Promise<LocationSuggestion[]> {
    const trimmed = query.trim();

    if (hasConfiguredLiveBackend()) {
      if (trimmed.length < 2) {
        return [];
      }
      const items = await apiRequest<BackendGeocodingResult[]>(
        `/api/geocoding/search?q=${encodeURIComponent(trimmed)}`,
      );
      return items.map((item) => ({
        id: item.id,
        label: item.label,
        area: item.area,
        coordinates: item.coordinates,
        source: 'openrouteservice',
      }));
    }

    const allKnown: LocationSuggestion[] = PUNE_LANDMARKS.map((item) => ({
      id: item.id,
      label: item.name,
      area: item.area,
      coordinates: item.coordinates,
      source: 'sample',
    }));

    if (!trimmed) return allKnown.slice(0, 6);
    const lower = trimmed.toLowerCase();
    return allKnown
      .filter(
        (item) =>
          item.label.toLowerCase().includes(lower) || item.area.toLowerCase().includes(lower),
      )
      .slice(0, 6);
  },

  async resolvePlaceToCoordinates(
    label: string,
    selectedCoords?: Coordinates | null,
  ): Promise<{ label: string; coordinates: Coordinates }> {
    if (selectedCoords) {
      return { label, coordinates: selectedCoords };
    }

    if (hasConfiguredLiveBackend()) {
      const results = await this.searchLocationSuggestions(label);
      if (results.length > 0) {
        return { label: results[0].label, coordinates: results[0].coordinates };
      }
      const landmarkFallback = findLocalLandmarkCoordinates(label);
      if (landmarkFallback) {
        return { label, coordinates: landmarkFallback };
      }
      throw new Error(`Could not find coordinates for "${label}". Please pick a suggested place.`);
    }

    const coords = findLocalLandmarkCoordinates(label) ?? { lat: 18.5165, lng: 73.8415 };
    return { label, coordinates: coords };
  },

  async planRoutes(
    origin: string,
    destination: string,
    options?: {
      originCoords?: Coordinates | null;
      destinationCoords?: Coordinates | null;
    },
  ): Promise<ServiceResult<RoutePlanResult>> {
    if (hasConfiguredLiveBackend()) {
      const [resolvedOrigin, resolvedDest] = await Promise.all([
        this.resolvePlaceToCoordinates(origin, options?.originCoords),
        this.resolvePlaceToCoordinates(destination, options?.destinationCoords),
      ]);

      if (isDemonstrationMode()) {
        return this.planDemoRoutes(
          resolvedOrigin.label,
          resolvedDest.label,
          resolvedOrigin.coordinates,
          resolvedDest.coordinates,
        );
      }

      const raw = await apiRequest<BackendRouteAnalyzeResponse>('/api/routes/analyze', {
        method: 'POST',
        body: JSON.stringify({
          origin: resolvedOrigin.coordinates,
          destination: resolvedDest.coordinates,
          origin_label: resolvedOrigin.label,
          destination_label: resolvedDest.label,
          request_alternatives: true,
        }),
      });

      const mappedRoutes: RouteOption[] = raw.routes.map((r) => ({
        id: r.id,
        title: r.title,
        isRecommended: r.is_recommended,
        viaSummary: r.via_summary,
        estimatedMinutes: r.estimated_minutes,
        distanceKm: r.distance_km,
        overallRisk: r.overall_risk,
        highRiskCount: r.high_risk_count,
        monitoredRiskCount: r.monitored_locations_near_route,
        recommendationReason: r.recommendation_reason,
        warningMessage: r.warning_message ?? undefined,
        monitoredLocationIds: r.encountered_location_ids,
        pathCoordinates: r.path_coordinates,
      }));

      return {
        data: {
          originLabel: raw.origin_label,
          destinationLabel: raw.destination_label,
          routes: mappedRoutes,
          recommendedRouteId: raw.recommended_route_id,
          coverageNotice: raw.coverage_notice,
          providerNote: raw.provider_note,
          generatedAt: raw.generated_at,
          source: 'live',
        },
        source: 'live',
        fetchedAt: raw.generated_at,
      };
    }

    const samplePlan = buildSampleRoutePlan(origin, destination);
    return {
      data: samplePlan,
      source: 'sample',
      fetchedAt: samplePlan.generatedAt,
    };
  },

  async planDemoRoutes(
    origin: string,
    destination: string,
    originCoords: Coordinates,
    destinationCoords: Coordinates,
  ): Promise<ServiceResult<RoutePlanResult>> {
    let demoSettings: Record<string, unknown> = {};
    try {
      demoSettings = JSON.parse(localStorage.getItem('jalpath-demo-settings') || '{}');
    } catch {
      demoSettings = {};
    }

    const raw = await apiRequest<BackendRouteAnalyzeResponse>('/api/demo/routes/analyze', {
      method: 'POST',
      body: JSON.stringify({
        origin: originCoords,
        destination: destinationCoords,
        origin_label: origin,
        destination_label: destination,
        request_alternatives: true,
        scenario_id:
          typeof demoSettings.scenarioId === 'string'
            ? demoSettings.scenarioId
            : 'normal',
        rainfall_intensity_mm_hr: demoSettings.rainfallIntensityMmHr,
        duration_minutes: demoSettings.durationMinutes,
        drainage_scale: demoSettings.drainageScale,
        terrain_slope_deg: demoSettings.terrainSlopeDeg,
        elevation_m: demoSettings.elevationM,
        catchment_scale: demoSettings.catchmentScale,
        low_point_scale: demoSettings.lowPointScale,
      }),
    });

    const mappedRoutes: RouteOption[] = raw.routes.map((r) => ({
      id: r.id,
      title: r.title,
      isRecommended: r.is_recommended,
      viaSummary: r.via_summary,
      estimatedMinutes: r.estimated_minutes,
      distanceKm: r.distance_km,
      overallRisk: r.overall_risk,
      highRiskCount: r.high_risk_count,
      monitoredRiskCount: r.monitored_locations_near_route,
      recommendationReason: r.recommendation_reason,
      warningMessage: r.warning_message ?? undefined,
      monitoredLocationIds: r.encountered_location_ids,
      pathCoordinates: r.path_coordinates,
    }));

    return {
      data: {
        originLabel: raw.origin_label,
        destinationLabel: raw.destination_label,
        routes: mappedRoutes,
        recommendedRouteId: raw.recommended_route_id,
        coverageNotice: raw.coverage_notice,
        providerNote: raw.provider_note,
        generatedAt: raw.generated_at,
        source: 'sample',
      },
      source: 'sample',
      fetchedAt: raw.generated_at,
    };
  },

  async resolveCurrentLocation(): Promise<{ label: string; coordinates: Coordinates }> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      throw new Error('Location detection is not supported in this browser.');
    }

    const position = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 60000,
      });
    }).catch((err: GeolocationPositionError) => {
      if (err.code === err.PERMISSION_DENIED) {
        throw new Error(
          'Location access was denied. Please allow location permission or enter your starting point.',
        );
      }
      if (err.code === err.TIMEOUT) {
        throw new Error('Could not determine your location in time. Please enter it manually.');
      }
      throw new Error('Unable to detect your current location right now.');
    });

    const coords: Coordinates = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
    };

    return {
      label: `Current location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
      coordinates: coords,
    };
  },
};
