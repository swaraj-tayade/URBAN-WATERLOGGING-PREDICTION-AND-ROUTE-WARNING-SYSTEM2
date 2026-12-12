import type {
  MonitoredLocation,
  RiskLevel,
  RoutePlanResult,
  ServiceResult,
  WaterloggingAlert,
  WeatherForecast,
} from '../types/jalpath';
import { apiRequest, hasConfiguredLiveBackend } from './apiClient';
import {
  buildSampleRoutePlan,
  SAMPLE_ALERTS,
  SAMPLE_MONITORED_LOCATIONS,
  SAMPLE_WEATHER_FORECAST,
} from './mockData';

/**
 * Domain service layer for JalPath.
 * Routes calls to the FastAPI backend when VITE_API_BASE_URL is configured and
 * VITE_USE_MOCK_DATA is set to 'false'; otherwise serves clearly labelled sample data.
 */

export const jalpathService = {
  async getWeatherForecast(): Promise<ServiceResult<WeatherForecast>> {
    if (hasConfiguredLiveBackend()) {
      const data = await apiRequest<WeatherForecast>('/weather/forecast');
      return {
        data: { ...data, source: 'live' },
        source: 'live',
        fetchedAt: new Date().toISOString(),
      };
    }

    return {
      data: SAMPLE_WEATHER_FORECAST,
      source: 'sample',
      fetchedAt: SAMPLE_WEATHER_FORECAST.lastUpdated,
    };
  },

  async getMonitoredLocations(
    riskFilter?: RiskLevel | 'all',
  ): Promise<ServiceResult<MonitoredLocation[]>> {
    if (hasConfiguredLiveBackend()) {
      const query = riskFilter && riskFilter !== 'all' ? `?risk=${riskFilter}` : '';
      const data = await apiRequest<MonitoredLocation[]>(`/locations${query}`);
      return {
        data: data.map((item) => ({ ...item, source: 'live' })),
        source: 'live',
        fetchedAt: new Date().toISOString(),
      };
    }

    const filtered =
      riskFilter && riskFilter !== 'all'
        ? SAMPLE_MONITORED_LOCATIONS.filter((loc) => loc.predictedRisk === riskFilter)
        : SAMPLE_MONITORED_LOCATIONS;

    return {
      data: filtered,
      source: 'sample',
      fetchedAt: SAMPLE_WEATHER_FORECAST.lastUpdated,
    };
  },

  async getLocationById(id: string): Promise<ServiceResult<MonitoredLocation | null>> {
    if (hasConfiguredLiveBackend()) {
      const data = await apiRequest<MonitoredLocation>(`/locations/${encodeURIComponent(id)}`);
      return {
        data: { ...data, source: 'live' },
        source: 'live',
        fetchedAt: new Date().toISOString(),
      };
    }

    const found = SAMPLE_MONITORED_LOCATIONS.find((loc) => loc.id === id) ?? null;
    return {
      data: found,
      source: 'sample',
      fetchedAt: SAMPLE_WEATHER_FORECAST.lastUpdated,
    };
  },

  async getAlerts(riskFilter?: RiskLevel | 'all'): Promise<ServiceResult<WaterloggingAlert[]>> {
    if (hasConfiguredLiveBackend()) {
      const query = riskFilter && riskFilter !== 'all' ? `?risk=${riskFilter}` : '';
      const data = await apiRequest<WaterloggingAlert[]>(`/alerts${query}`);
      return {
        data: data.map((alert) => ({ ...alert, source: 'live' })),
        source: 'live',
        fetchedAt: new Date().toISOString(),
      };
    }

    const filtered =
      riskFilter && riskFilter !== 'all'
        ? SAMPLE_ALERTS.filter((alert) => alert.riskLevel === riskFilter)
        : SAMPLE_ALERTS;

    return {
      data: filtered,
      source: 'sample',
      fetchedAt: SAMPLE_WEATHER_FORECAST.lastUpdated,
    };
  },

  async planSaferRoute(
    origin: string,
    destination: string,
  ): Promise<ServiceResult<RoutePlanResult>> {
    if (hasConfiguredLiveBackend()) {
      const data = await apiRequest<RoutePlanResult>('/routes/plan', {
        method: 'POST',
        body: JSON.stringify({ origin, destination }),
      });
      return {
        data: { ...data, source: 'live' },
        source: 'live',
        fetchedAt: new Date().toISOString(),
      };
    }

    const samplePlan = buildSampleRoutePlan(origin, destination);
    return {
      data: samplePlan,
      source: 'sample',
      fetchedAt: samplePlan.generatedAt,
    };
  },
};
