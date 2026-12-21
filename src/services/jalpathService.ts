import type {
  MonitoredLocation,
  RainIntensity,
  RiskLevel,
  ServiceResult,
  WaterloggingAlert,
  WaterloggingReportInput,
  WaterloggingReportRecord,
  WeatherForecast,
  DemoPredictionBatch,
  DemoScenario,
} from '../types/jalpath';
import { apiRequest, hasConfiguredLiveBackend, isDemonstrationMode } from './apiClient';
import {
  SAMPLE_ALERTS,
  SAMPLE_MONITORED_LOCATIONS,
  SAMPLE_WEATHER_FORECAST,
} from './mockData';

interface BackendWeatherResponse {
  city: string;
  area_label: string;
  current_temperature_c: number | null;
  current_condition: string;
  current_rainfall_mm_hr: number | null;
  current_intensity: RainIntensity;
  next_three_hours_total_mm: number | null;
  next_six_hours_total_mm: number | null;
  increases_waterlogging_risk: boolean;
  commuter_advisory: string;
  last_updated: string;
  attribution: string;
  hourly: {
    time_label: string;
    precipitation_mm: number | null;
    rain_mm: number | null;
    precipitation_probability: number | null;
    condition: string;
    intensity_label: RainIntensity;
  }[];
}

interface BackendLocationWithPrediction {
  location: {
    id: string;
    name: string;
    area: string;
    road_segment: string;
    coordinates: { lat: number; lng: number };
    data_quality: 'verified' | 'estimated' | 'demonstration';
    verification_status: string;
  };
  prediction: {
    status: 'available' | 'unavailable';
    risk_level: RiskLevel | null;
    predicted_depth_cm: number | null;
    forecast_period: string;
    rainfall_input_mm_hr: number | null;
    precipitation_probability: number | null;
    road_condition: string;
    recommended_action: string;
    unavailable_reason: string | null;
    last_updated: string;
  };
}

interface BackendAlertItem {
  id: string;
  location_id: string;
  location_name: string;
  risk_level: RiskLevel;
  category: 'forecast_prediction' | 'user_report' | 'verified_observation';
  description: string;
  recommended_action: string;
  issued_at: string;
  data_quality: 'verified' | 'estimated' | 'demonstration';
}

interface BackendReportResponse {
  id: string;
  location_id: string | null;
  location_name: string;
  observed_severity: RiskLevel;
  description: string;
  verification_status: 'unverified_user_report' | 'verified_observation';
  created_at: string;
}

function mapBackendLocation(item: BackendLocationWithPrediction): MonitoredLocation {
  const { location, prediction } = item;
  const rainText =
    prediction.rainfall_input_mm_hr !== null
      ? `${prediction.rainfall_input_mm_hr.toFixed(1)} mm/hr peak rain in ${prediction.forecast_period.toLowerCase()}.`
      : 'Forecast rainfall unavailable.';

  return {
    id: location.id,
    name: location.name,
    area: location.area,
    roadSegment: location.road_segment,
    coordinates: location.coordinates,
    predictedRisk: prediction.risk_level,
    predictionStatus: prediction.status,
    predictedDepthCm: prediction.predicted_depth_cm,
    forecastPeriod: prediction.forecast_period,
    roadCondition: prediction.road_condition,
    recommendedAction: prediction.recommended_action,
    forecastSummary: rainText,
    upcomingRainMmHr: prediction.rainfall_input_mm_hr,
    precipitationProbability: prediction.precipitation_probability,
    dataQuality: location.data_quality,
    verificationStatus: location.verification_status,
    unavailableReason: prediction.unavailable_reason,
    lastUpdated: prediction.last_updated,
    source: 'live',
  };
}

function readDemoSettingsPayload() {
  try {
    const raw = localStorage.getItem('jalpath-demo-settings');
    const value = raw ? JSON.parse(raw) : {};
    return {
      scenario_id: typeof value.scenarioId === 'string' ? value.scenarioId : 'normal',
      location_id:
        typeof value.locationId === 'string' && value.locationId ? value.locationId : null,
      rainfall_intensity_mm_hr: value.rainfallIntensityMmHr,
      duration_minutes: value.durationMinutes,
      drainage_scale: value.drainageScale,
      terrain_slope_deg: value.terrainSlopeDeg,
      elevation_m: value.elevationM,
      catchment_scale: value.catchmentScale,
      low_point_scale: value.lowPointScale,
    };
  } catch {
    return { scenario_id: 'normal' };
  }
}

function mapDemoLocation(item: DemoPredictionBatch['locations'][number]): MonitoredLocation {
  const { location, prediction } = item;
  return {
    id: location.id,
    name: location.name,
    area: location.area,
    roadSegment: location.road_segment,
    coordinates: location.coordinates,
    predictedRisk: prediction.risk_level,
    predictionStatus: prediction.status,
    predictedDepthCm: prediction.predicted_depth_cm,
    forecastPeriod: prediction.forecast_period,
    roadCondition: prediction.road_condition,
    recommendedAction: prediction.recommended_action,
    forecastSummary: `Synthetic rainfall input: ${prediction.rainfall_input_mm_hr ?? 0} mm/hr.`,
    upcomingRainMmHr: prediction.rainfall_input_mm_hr,
    precipitationProbability: prediction.precipitation_probability,
    dataQuality: 'demonstration',
    verificationStatus: location.verification_status,
    unavailableReason: prediction.unavailable_reason,
    lastUpdated: prediction.last_updated,
    source: 'sample',
  };
}

export const jalpathService = {
  async getWeatherForecast(): Promise<ServiceResult<WeatherForecast>> {
    if (isDemonstrationMode()) {
      const payload = readDemoSettingsPayload();
      const rainfall =
        typeof payload.rainfall_intensity_mm_hr === 'number'
          ? payload.rainfall_intensity_mm_hr
          : 5;
      const intensity: RainIntensity =
        rainfall >= 30 ? 'Heavy' : rainfall >= 10 ? 'Moderate' : rainfall > 0 ? 'Light' : 'None';
      const now = new Date().toISOString();
      return {
        data: {
          city: 'Pune',
          areaLabel: 'Synthetic demonstration',
          currentCondition: intensity === 'None' ? 'No synthetic rain' : `${intensity} synthetic rain`,
          temperatureC: null,
          currentRainfallMmHr: rainfall,
          currentIntensity: intensity,
          nextThreeHoursTotalMm: rainfall,
          nextSixHoursTotalMm: rainfall,
          commuterAdvisory: 'Demonstration input only; not a live weather forecast.',
          increasesWaterloggingRisk: rainfall >= 5,
          hourly: [
            {
              timeLabel: 'Demo',
              rainfallMmHr: rainfall,
              precipitationProbability: 100,
              intensity,
              condition: 'Synthetic rainfall input',
            },
          ],
          lastUpdated: now,
          attribution: 'Synthetic demonstration weather input; not measured or forecast data.',
          source: 'sample',
        },
        source: 'sample',
        fetchedAt: now,
      };
    }

    if (hasConfiguredLiveBackend()) {
      const raw = await apiRequest<BackendWeatherResponse>('/api/weather/forecast');
      const mapped: WeatherForecast = {
        city: raw.city,
        areaLabel: raw.area_label,
        currentCondition: raw.current_condition,
        temperatureC: raw.current_temperature_c,
        currentRainfallMmHr: raw.current_rainfall_mm_hr,
        currentIntensity: raw.current_intensity,
        nextThreeHoursTotalMm: raw.next_three_hours_total_mm,
        nextSixHoursTotalMm: raw.next_six_hours_total_mm,
        commuterAdvisory: raw.commuter_advisory,
        increasesWaterloggingRisk: raw.increases_waterlogging_risk,
        hourly: raw.hourly.map((slot) => ({
          timeLabel: slot.time_label,
          rainfallMmHr: slot.rain_mm ?? slot.precipitation_mm,
          precipitationProbability: slot.precipitation_probability,
          intensity: slot.intensity_label,
          condition: slot.condition,
        })),
        lastUpdated: raw.last_updated,
        attribution: raw.attribution,
        source: 'live',
      };
      return {
        data: mapped,
        source: 'live',
        fetchedAt: raw.last_updated,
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
    if (isDemonstrationMode()) {
      const payload = readDemoSettingsPayload();
      const raw = await apiRequest<DemoPredictionBatch>('/api/demo/predictions', {
        method: 'POST',
        body: JSON.stringify({ ...payload, location_id: null }),
      });
      const mapped = raw.locations
        .map(mapDemoLocation)
        .filter((loc) =>
          !riskFilter || riskFilter === 'all' ? true : loc.predictedRisk === riskFilter,
        );
      return {
        data: mapped,
        source: 'sample',
        fetchedAt: raw.locations[0]?.prediction.last_updated ?? new Date().toISOString(),
      };
    }

    if (hasConfiguredLiveBackend()) {
      const query = riskFilter && riskFilter !== 'all' ? `?risk=${riskFilter}` : '';
      const raw = await apiRequest<BackendLocationWithPrediction[]>(`/api/locations${query}`);
      return {
        data: raw.map(mapBackendLocation),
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
    if (isDemonstrationMode()) {
      const payload = readDemoSettingsPayload();
      const raw = await apiRequest<DemoPredictionBatch>('/api/demo/predictions', {
        method: 'POST',
        body: JSON.stringify({ ...payload, location_id: id }),
      });
      const item = raw.locations[0];
      return {
        data: item ? mapDemoLocation(item) : null,
        source: 'sample',
        fetchedAt: item?.prediction.last_updated ?? new Date().toISOString(),
      };
    }

    if (hasConfiguredLiveBackend()) {
      const raw = await apiRequest<BackendLocationWithPrediction>(
        `/api/locations/${encodeURIComponent(id)}`,
      );
      return {
        data: mapBackendLocation(raw),
        source: 'live',
        fetchedAt: raw.prediction.last_updated,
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
    if (isDemonstrationMode()) {
      const payload = readDemoSettingsPayload();
      const raw = await apiRequest<DemoPredictionBatch>('/api/demo/predictions', {
        method: 'POST',
        body: JSON.stringify({ ...payload, location_id: null }),
      });
      const alerts: WaterloggingAlert[] = raw.locations.flatMap(({ location, prediction }) => {
        if (!prediction.risk_level) return [];
        if (
          riskFilter &&
          riskFilter !== 'all' &&
          prediction.risk_level !== riskFilter
        ) {
          return [];
        }
        return [{
          id: `demo-${location.id}`,
          locationId: location.id,
          locationName: location.name,
          riskLevel: prediction.risk_level,
          category: 'forecast_prediction' as const,
          description: `Demonstration prediction: ${prediction.road_condition}`,
          recommendedAction: prediction.recommended_action,
          issuedAt: prediction.last_updated,
          dataQuality: 'demonstration' as const,
          source: 'sample' as const,
        }];
      });
      return {
        data: alerts,
        source: 'sample',
        fetchedAt: raw.locations[0]?.prediction.last_updated ?? new Date().toISOString(),
      };
    }

    if (hasConfiguredLiveBackend()) {
      const query = riskFilter && riskFilter !== 'all' ? `?risk=${riskFilter}` : '';
      const raw = await apiRequest<BackendAlertItem[]>(`/api/alerts${query}`);
      return {
        data: raw.map((item) => ({
          id: item.id,
          locationId: item.location_id,
          locationName: item.location_name,
          riskLevel: item.risk_level,
          category: item.category,
          description: item.description,
          recommendedAction: item.recommended_action,
          issuedAt: item.issued_at,
          dataQuality: item.data_quality,
          source: 'live',
        })),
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

  async getDemoScenarios(): Promise<DemoScenario[]> {
    return apiRequest<DemoScenario[]>('/api/demo/scenarios');
  },

  async getDemoPredictions(
    overrides?: Partial<{
      scenarioId: string;
      locationId: string | null;
      rainfallIntensityMmHr: number;
      durationMinutes: number;
      drainageScale: number;
      terrainSlopeDeg: number;
      elevationM: number | null;
      catchmentScale: number;
      lowPointScale: number;
    }>,
  ): Promise<DemoPredictionBatch> {
    const stored = readDemoSettingsPayload();
    const payload = {
      ...stored,
      ...(overrides?.scenarioId ? { scenario_id: overrides.scenarioId } : {}),
      ...(overrides?.locationId !== undefined
        ? { location_id: overrides.locationId }
        : {}),
      ...(overrides?.rainfallIntensityMmHr !== undefined
        ? { rainfall_intensity_mm_hr: overrides.rainfallIntensityMmHr }
        : {}),
      ...(overrides?.durationMinutes !== undefined
        ? { duration_minutes: overrides.durationMinutes }
        : {}),
      ...(overrides?.drainageScale !== undefined
        ? { drainage_scale: overrides.drainageScale }
        : {}),
      ...(overrides?.terrainSlopeDeg !== undefined
        ? { terrain_slope_deg: overrides.terrainSlopeDeg }
        : {}),
      ...(overrides?.elevationM !== undefined
        ? { elevation_m: overrides.elevationM }
        : {}),
      ...(overrides?.catchmentScale !== undefined
        ? { catchment_scale: overrides.catchmentScale }
        : {}),
      ...(overrides?.lowPointScale !== undefined
        ? { low_point_scale: overrides.lowPointScale }
        : {}),
    };
    return apiRequest<DemoPredictionBatch>('/api/demo/predictions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async submitReport(input: WaterloggingReportInput): Promise<WaterloggingReportRecord> {
    if (isDemonstrationMode()) {
      throw new Error('Cannot submit a real report while Demonstration Mode is active.');
    }
    if (!hasConfiguredLiveBackend()) {
      throw new Error('Cannot submit live reports in offline demonstration mode.');
    }

    const raw = await apiRequest<BackendReportResponse>('/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        location_id: input.locationId || null,
        location_name: input.locationName,
        coordinates: input.coordinates || null,
        observed_severity: input.observedSeverity,
        description: input.description,
      }),
    });

    return {
      id: raw.id,
      locationId: raw.location_id,
      locationName: raw.location_name,
      observedSeverity: raw.observed_severity,
      description: raw.description,
      verificationStatus: raw.verification_status,
      createdAt: raw.created_at,
    };
  },
};
