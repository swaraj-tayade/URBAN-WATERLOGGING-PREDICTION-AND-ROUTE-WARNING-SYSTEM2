export type RiskLevel = 'low' | 'medium' | 'high';

export type DataSource = 'live' | 'sample';

export type RainIntensity = 'None' | 'Light' | 'Moderate' | 'Heavy';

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
  predictedRisk: RiskLevel;
  roadCondition: string;
  recommendedAction: string;
  forecastSummary: string;
  upcomingRainMmHr: number;
  lastUpdated: string;
  source: DataSource;
}

export interface HourlyRainfall {
  timeLabel: string;
  rainfallMmHr: number;
  intensity: RainIntensity;
  condition: string;
}

export interface WeatherForecast {
  city: string;
  areaLabel: string;
  currentCondition: string;
  temperatureC: number;
  currentRainfallMmHr: number;
  currentIntensity: RainIntensity;
  nextThreeHoursTotalMm: number;
  nextSixHoursTotalMm: number;
  commuterAdvisory: string;
  increasesWaterloggingRisk: boolean;
  hourly: HourlyRainfall[];
  lastUpdated: string;
  source: DataSource;
}

export interface WaterloggingAlert {
  id: string;
  locationId: string;
  locationName: string;
  riskLevel: RiskLevel;
  description: string;
  recommendedAction: string;
  issuedAt: string;
  source: DataSource;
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
  source: DataSource;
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
  generatedAt: string;
  source: DataSource;
}

export interface ServiceResult<T> {
  data: T;
  source: DataSource;
  fetchedAt: string;
}
