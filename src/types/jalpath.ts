export type RiskLevel = 'low' | 'medium' | 'high';

export type DataSource = 'live' | 'sample';

export type DataQuality = 'verified' | 'estimated' | 'demonstration';

export type PredictionStatus = 'available' | 'unavailable';

export type AlertCategory = 'forecast_prediction' | 'user_report' | 'verified_observation';

export type RainIntensity = 'None' | 'Light' | 'Moderate' | 'Heavy' | 'Unavailable';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface MonitoredLocation {
  id: string;
  name: string;
  area: string;
  roadSegment: string;
  coordinates: Coordinates;
  predictedRisk: RiskLevel | null;
  predictionStatus: PredictionStatus;
  predictedDepthCm?: number | null;
  forecastPeriod?: string;
  roadCondition: string;
  recommendedAction: string;
  forecastSummary: string;
  upcomingRainMmHr: number | null;
  precipitationProbability?: number | null;
  dataQuality: DataQuality;
  verificationStatus: string;
  unavailableReason?: string | null;
  lastUpdated: string;
  source: DataSource;
}

export interface HourlyRainfall {
  timeLabel: string;
  rainfallMmHr: number | null;
  precipitationProbability?: number | null;
  intensity: RainIntensity;
  condition: string;
}

export interface WeatherForecast {
  city: string;
  areaLabel: string;
  currentCondition: string;
  temperatureC: number | null;
  currentRainfallMmHr: number | null;
  currentIntensity: RainIntensity;
  nextThreeHoursTotalMm: number | null;
  nextSixHoursTotalMm: number | null;
  commuterAdvisory: string;
  increasesWaterloggingRisk: boolean;
  hourly: HourlyRainfall[];
  lastUpdated: string;
  attribution?: string;
  source: DataSource;
}

export interface WaterloggingAlert {
  id: string;
  locationId: string;
  locationName: string;
  riskLevel: RiskLevel;
  category: AlertCategory;
  description: string;
  recommendedAction: string;
  issuedAt: string;
  dataQuality?: DataQuality;
  source: DataSource;
}

export interface WaterloggingReportInput {
  locationId?: string;
  locationName: string;
  coordinates?: Coordinates;
  observedSeverity: RiskLevel;
  description: string;
}

export interface WaterloggingReportRecord {
  id: string;
  locationId?: string | null;
  locationName: string;
  observedSeverity: RiskLevel;
  description: string;
  verificationStatus: 'unverified_user_report' | 'verified_observation';
  createdAt: string;
}

export interface PuneLandmark {
  id: string;
  name: string;
  area: string;
  coordinates: Coordinates;
}

export interface LocationSuggestion {
  id: string;
  label: string;
  area: string;
  coordinates: Coordinates;
  source: 'openrouteservice' | 'sample';
}

export interface RouteOption {
  id: string;
  title: string;
  isRecommended: boolean;
  viaSummary: string;
  estimatedMinutes: number;
  distanceKm: number;
  overallRisk: RiskLevel;
  highRiskCount: number;
  monitoredRiskCount: number;
  recommendationReason: string;
  warningMessage?: string;
  monitoredLocationIds: string[];
  pathCoordinates: [number, number][];
}

export interface RoutePlanResult {
  originLabel: string;
  destinationLabel: string;
  routes: RouteOption[];
  recommendedRouteId: string;
  coverageNotice?: string;
  providerNote?: string | null;
  generatedAt: string;
  source: DataSource;
}

export interface ServiceResult<T> {
  data: T;
  source: DataSource;
  fetchedAt: string;
}

export interface DemoScenario {
  id: string;
  label: string;
  rainfall_intensity_mm_hr: number;
  duration_minutes: number;
  drainage_scale: number;
  terrain_slope_deg: number;
  elevation_m: number | null;
  catchment_scale: number;
  low_point_scale: number;
}

export interface DemoPredictionBatch {
  mode: 'demonstration';
  banner: string;
  scenario_id: string;
  scenario_label: string;
  rainfall_intensity_mm_hr: number;
  duration_minutes: number;
  drainage_scale: number;
  terrain_slope_deg: number;
  elevation_m: number | null;
  catchment_scale: number;
  low_point_scale: number;
  locations: DemoLocationWithPrediction[];
  technical_note: string;
}

export interface DemoLocationWithPrediction {
  location: {
    id: string;
    name: string;
    area: string;
    road_segment: string;
    coordinates: Coordinates;
    data_quality: DataQuality;
    verification_status: string;
  };
  prediction: {
    status: PredictionStatus;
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
