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
