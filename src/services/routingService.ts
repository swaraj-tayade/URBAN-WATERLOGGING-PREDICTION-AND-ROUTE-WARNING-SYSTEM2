import type {
  LocationSuggestion,
  RiskLevel,
  RouteOption,
  RoutePlanResult,
  ServiceResult,
} from '../types/jalpath';
import { apiRequest, hasConfiguredLiveBackend } from './apiClient';
import {
  buildSampleRoutePlan,
  PUNE_LANDMARKS,
  SAMPLE_MONITORED_LOCATIONS,
} from './mockData';

/**
 * Routing & geocoding service separated cleanly from UI components.
 * Supports multi-route backend responses without fabricating extra routes
 * when a live routing provider returns only a single route.
 */

const RISK_PENALTY: Record<RiskLevel, number> = {
  low: 0,
  medium: 18,
  high: 60,
};

/**
 * Ranks routes balancing travel time, distance, and waterlogging risk.
 * Never automatically chooses the fastest route if it carries higher waterlogging risk.
 */
export function selectRecommendedRouteId(routes: RouteOption[]): string {
  if (routes.length === 0) return '';
  if (routes.length === 1) return routes[0].id;

  const sorted = [...routes].sort((a, b) => {
    const scoreA =
      RISK_PENALTY[a.overallRisk] + a.highRiskCount * 40 + a.estimatedMinutes * 0.8 + a.distanceKm;
    const scoreB =
      RISK_PENALTY[b.overallRisk] + b.highRiskCount * 40 + b.estimatedMinutes * 0.8 + b.distanceKm;
    return scoreA - scoreB;
  });

  return sorted[0].id;
}

interface LegacyOrModernRoutePayload {
  originLabel: string;
  destinationLabel: string;
  routes?: RouteOption[];
  suggestedRoute?: RouteOption;
  alternativeRoute?: RouteOption;
  recommendedRouteId?: string;
  generatedAt: string;
}

function normalizeRouteResponse(payload: LegacyOrModernRoutePayload): RoutePlanResult {
  let routes: RouteOption[] = [];

  if (Array.isArray(payload.routes) && payload.routes.length > 0) {
    routes = payload.routes;
  } else {
    if (payload.suggestedRoute) routes.push(payload.suggestedRoute);
    if (payload.alternativeRoute) routes.push(payload.alternativeRoute);
  }

  const recommendedId = payload.recommendedRouteId || selectRecommendedRouteId(routes);
  const normalizedRoutes = routes.map((route) => ({
    ...route,
    isRecommended: route.id === recommendedId,
  }));

  // Keep recommended route first for clear scanning
  normalizedRoutes.sort((a, b) => Number(b.isRecommended) - Number(a.isRecommended));

  return {
    originLabel: payload.originLabel,
    destinationLabel: payload.destinationLabel,
    routes: normalizedRoutes,
    recommendedRouteId: recommendedId,
    generatedAt: payload.generatedAt,
    source: 'live',
  };
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const routingService = {
  async planRoutes(origin: string, destination: string): Promise<ServiceResult<RoutePlanResult>> {
    if (hasConfiguredLiveBackend()) {
      const payload = await apiRequest<LegacyOrModernRoutePayload>('/routes/plan', {
        method: 'POST',
        body: JSON.stringify({ origin, destination }),
      });
      const normalized = normalizeRouteResponse(payload);
      return {
        data: normalized,
        source: 'live',
        fetchedAt: new Date().toISOString(),
      };
    }

    const samplePlan = buildSampleRoutePlan(origin, destination);
    const recommendedId = selectRecommendedRouteId(samplePlan.routes);
    const rankedRoutes = samplePlan.routes
      .map((r) => ({ ...r, isRecommended: r.id === recommendedId }))
      .sort((a, b) => Number(b.isRecommended) - Number(a.isRecommended));

    const finalPlan: RoutePlanResult = {
      ...samplePlan,
      routes: rankedRoutes,
      recommendedRouteId: recommendedId,
    };

    return {
      data: finalPlan,
      source: 'sample',
      fetchedAt: finalPlan.generatedAt,
    };
  },

  async searchLocationSuggestions(query: string): Promise<LocationSuggestion[]> {
    const trimmed = query.trim();

    if (hasConfiguredLiveBackend()) {
      try {
        const results = await apiRequest<LocationSuggestion[]>(
          `/locations/search?q=${encodeURIComponent(trimmed)}`,
        );
        return results.map((item) => ({ ...item, source: 'live' }));
      } catch {
        // Return empty suggestions if autocomplete endpoint is unavailable
        return [];
      }
    }

    const allKnown: LocationSuggestion[] = [
      ...PUNE_LANDMARKS.map((item) => ({
        id: item.id,
        label: item.name,
        area: item.area,
        coordinates: item.coordinates,
        source: 'sample' as const,
      })),
      ...SAMPLE_MONITORED_LOCATIONS.map((loc) => ({
        id: loc.id,
        label: loc.name,
        area: loc.area,
        coordinates: loc.coordinates,
        source: 'sample' as const,
      })),
    ];

    if (!trimmed) {
      return allKnown.slice(0, 6);
    }

    const lower = trimmed.toLowerCase();
    return allKnown
      .filter(
        (item) =>
          item.label.toLowerCase().includes(lower) || item.area.toLowerCase().includes(lower),
      )
      .slice(0, 6);
  },

  async resolveCurrentLocationLabel(): Promise<string> {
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
          'Location access was denied. Please allow location permission or type your starting point.',
        );
      }
      if (err.code === err.TIMEOUT) {
        throw new Error('Could not determine your location in time. Please enter it manually.');
      }
      throw new Error('Unable to detect your current location right now.');
    });

    const { latitude, longitude } = position.coords;

    if (hasConfiguredLiveBackend()) {
      try {
        const res = await apiRequest<{ label: string }>(
          `/locations/reverse?lat=${latitude}&lng=${longitude}`,
        );
        if (res.label) return res.label;
      } catch {
        // Fall through to nearest Pune landmark or coordinate label
      }
    }

    let nearestName: string | null = null;
    let nearestDistanceKm = Infinity;

    for (const landmark of PUNE_LANDMARKS) {
      const dist = haversineKm(
        latitude,
        longitude,
        landmark.coordinates.lat,
        landmark.coordinates.lng,
      );
      if (dist < nearestDistanceKm) {
        nearestDistanceKm = dist;
        nearestName = landmark.name;
      }
    }

    if (nearestName && nearestDistanceKm <= 6) {
      return nearestName;
    }

    return `Current location (${latitude.toFixed(3)}, ${longitude.toFixed(3)})`;
  },
};
