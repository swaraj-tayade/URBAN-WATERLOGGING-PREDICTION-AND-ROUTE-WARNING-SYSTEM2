import type {
  MonitoredLocation,
  PuneLandmark,
  RouteOption,
  RoutePlanResult,
  WaterloggingAlert,
  WeatherForecast,
} from '../types/jalpath';

/**
 * Sample demonstration dataset for Pune monitored locations.
 * Used only when the live FastAPI backend is not connected.
 * Every record is explicitly marked with `source: 'sample'`.
 */

const SAMPLE_UPDATED_AT = '2026-12-11T19:15:00+05:30';

export const PUNE_CENTER: [number, number] = [18.5165, 73.8415];

export const SAMPLE_MONITORED_LOCATIONS: MonitoredLocation[] = [
  {
    id: 'shivajinagar-underpass',
    name: 'Shivajinagar Underpass (Sancheti Chowk)',
    area: 'Shivajinagar',
    roadSegment: 'Old Mumbai–Pune Hwy approach & underpass lane',
    coordinates: { lat: 18.5306, lng: 73.8482 },
    predictedRisk: 'high',
    roadCondition: 'Surface water accumulation expected in the underpass dip; slow single-lane movement.',
    recommendedAction: 'Avoid the underpass; use FC Road or Sangamwadi detour if travelling towards Deccan.',
    forecastSummary: 'Moderate-to-heavy showers likely over the next 2 hours (16–22 mm/hr).',
    upcomingRainMmHr: 18,
    lastUpdated: SAMPLE_UPDATED_AT,
    source: 'sample',
  },
  {
    id: 'dandekar-bridge',
    name: 'Dandekar Bridge (Sinhagad Road)',
    area: 'Dattawadi / Sinhagad Road',
    roadSegment: 'Lal Bahadur Shastri Road – Dandekar Bridge junction',
    coordinates: { lat: 18.5042, lng: 73.843 },
    predictedRisk: 'high',
    roadCondition: 'Low-lying junction prone to runoff pooling near the bridge approach.',
    recommendedAction: 'Avoid if possible; take Tilak Road or Sarasbaug bypass instead.',
    forecastSummary: 'Steady rainfall expected to continue for the next 3 hours (14–19 mm/hr).',
    upcomingRainMmHr: 16,
    lastUpdated: SAMPLE_UPDATED_AT,
    source: 'sample',
  },
  {
    id: 'swargate-junction',
    name: 'Swargate Junction (Jedhe Chowk)',
    area: 'Swargate',
    roadSegment: 'Jedhe Chowk slip roads & bus terminus frontage',
    coordinates: { lat: 18.5018, lng: 73.8636 },
    predictedRisk: 'medium',
    roadCondition: 'Shallow water pooling likely near kerbside lanes and outer turn lanes.',
    recommendedAction: 'Drive with caution, keep to middle lanes, and allow extra travel time.',
    forecastSummary: 'Moderate rainfall expected in spells over the next 3 hours (10–14 mm/hr).',
    upcomingRainMmHr: 12,
    lastUpdated: SAMPLE_UPDATED_AT,
    source: 'sample',
  },
  {
    id: 'kothrud-depot',
    name: 'Kothrud Depot (Paud Road)',
    area: 'Kothrud',
    roadSegment: 'Paud Road near Kothrud Bus Depot junction',
    coordinates: { lat: 18.5074, lng: 73.8077 },
    predictedRisk: 'medium',
    roadCondition: 'Patchy surface water near bus bay and low shoulder sections.',
    recommendedAction: 'Reduce speed near depot entry and watch for two-wheeler braking distance.',
    forecastSummary: 'Light-to-moderate showers forecast over the next 2 hours (8–12 mm/hr).',
    upcomingRainMmHr: 10,
    lastUpdated: SAMPLE_UPDATED_AT,
    source: 'sample',
  },
  {
    id: 'jm-road-deccan',
    name: 'JM Road – Deccan Gymkhana',
    area: 'Deccan Gymkhana',
    roadSegment: 'Jangli Maharaj Road near Bal Gandharva Chowk',
    coordinates: { lat: 18.5196, lng: 73.8415 },
    predictedRisk: 'low',
    roadCondition: 'Main carriageway clear with minor kerb-side puddles.',
    recommendedAction: 'Normal commute expected; standard wet-road caution advised.',
    forecastSummary: 'Light intermittent rain expected over the next 3 hours (4–7 mm/hr).',
    upcomingRainMmHr: 6,
    lastUpdated: SAMPLE_UPDATED_AT,
    source: 'sample',
  },
];

export const SAMPLE_WEATHER_FORECAST: WeatherForecast = {
  city: 'Pune',
  areaLabel: 'Pune Central & Inner Suburbs',
  currentCondition: 'Moderate Rain',
  temperatureC: 24,
  currentRainfallMmHr: 14,
  currentIntensity: 'Moderate',
  nextThreeHoursTotalMm: 38,
  nextSixHoursTotalMm: 56,
  increasesWaterloggingRisk: true,
  commuterAdvisory:
    'Moderate to heavy spells over the next 3 hours may raise waterlogging risk at Shivajinagar Underpass and Dandekar Bridge.',
  lastUpdated: SAMPLE_UPDATED_AT,
  source: 'sample',
  hourly: [
    { timeLabel: '19:30', rainfallMmHr: 14, intensity: 'Moderate', condition: 'Moderate rain' },
    { timeLabel: '20:30', rainfallMmHr: 19, intensity: 'Heavy', condition: 'Heavy spell' },
    { timeLabel: '21:30', rainfallMmHr: 15, intensity: 'Moderate', condition: 'Steady rain' },
    { timeLabel: '22:30', rainfallMmHr: 10, intensity: 'Moderate', condition: 'Light-moderate rain' },
    { timeLabel: '23:30', rainfallMmHr: 6, intensity: 'Light', condition: 'Light rain' },
    { timeLabel: '00:30', rainfallMmHr: 4, intensity: 'Light', condition: 'Passing showers' },
    { timeLabel: '01:30', rainfallMmHr: 3, intensity: 'Light', condition: 'Drizzle' },
    { timeLabel: '02:30', rainfallMmHr: 2, intensity: 'Light', condition: 'Cloudy with drizzle' },
    { timeLabel: '03:30', rainfallMmHr: 1, intensity: 'Light', condition: 'Mostly cloudy' },
    { timeLabel: '04:30', rainfallMmHr: 0, intensity: 'None', condition: 'Overcast' },
  ],
};

export const SAMPLE_ALERTS: WaterloggingAlert[] = [
  {
    id: 'alert-shivajinagar-high',
    locationId: 'shivajinagar-underpass',
    locationName: 'Shivajinagar Underpass (Sancheti Chowk)',
    riskLevel: 'high',
    description:
      'High waterlogging risk predicted near Shivajinagar Underpass. Avoid this road if possible.',
    recommendedAction:
      'Use Fergusson College Road or Sangamwadi route until rainfall intensity eases.',
    issuedAt: '2026-12-11T19:10:00+05:30',
    source: 'sample',
  },
  {
    id: 'alert-dandekar-high',
    locationId: 'dandekar-bridge',
    locationName: 'Dandekar Bridge (Sinhagad Road)',
    riskLevel: 'high',
    description:
      'High waterlogging risk predicted near Dandekar Bridge approach. Avoid this road if possible.',
    recommendedAction:
      'Divert via Tilak Road or Sarasbaug road when travelling between Sinhagad Road and central Pune.',
    issuedAt: '2026-12-11T19:05:00+05:30',
    source: 'sample',
  },
  {
    id: 'alert-swargate-med',
    locationId: 'swargate-junction',
    locationName: 'Swargate Junction (Jedhe Chowk)',
    riskLevel: 'medium',
    description:
      'Moderate rainfall expected. Drive with caution near Swargate Junction slip roads.',
    recommendedAction:
      'Keep to central lanes and expect slower bus and two-wheeler movement.',
    issuedAt: '2026-12-11T18:50:00+05:30',
    source: 'sample',
  },
  {
    id: 'alert-kothrud-med',
    locationId: 'kothrud-depot',
    locationName: 'Kothrud Depot (Paud Road)',
    riskLevel: 'medium',
    description:
      'Moderate rainfall expected. Drive with caution near monitored low-lying spots on Paud Road.',
    recommendedAction: 'Watch for shallow water pooling near Kothrud Depot entrance.',
    issuedAt: '2026-12-11T18:40:00+05:30',
    source: 'sample',
  },
  {
    id: 'alert-jm-road-low',
    locationId: 'jm-road-deccan',
    locationName: 'JM Road – Deccan Gymkhana',
    riskLevel: 'low',
    description:
      'Risk level has decreased near JM Road – Deccan Gymkhana as earlier showers lightened.',
    recommendedAction: 'Road remains passable; stay alert for slick markings near crossings.',
    issuedAt: '2026-12-11T18:20:00+05:30',
    source: 'sample',
  },
];

export const PUNE_LANDMARKS: PuneLandmark[] = [
  { id: 'kothrud', name: 'Kothrud (Karve Statue)', area: 'Kothrud', coordinates: { lat: 18.5046, lng: 73.8165 } },
  { id: 'deccan', name: 'Deccan Gymkhana', area: 'Deccan', coordinates: { lat: 18.5162, lng: 73.8412 } },
  { id: 'shivajinagar', name: 'Shivajinagar Station', area: 'Shivajinagar', coordinates: { lat: 18.5322, lng: 73.8518 } },
  { id: 'pune-station', name: 'Pune Railway Station', area: 'Camp / Station', coordinates: { lat: 18.5289, lng: 73.8744 } },
  { id: 'swargate', name: 'Swargate Bus Stand', area: 'Swargate', coordinates: { lat: 18.5018, lng: 73.8636 } },
  { id: 'sinhagad-road', name: 'Sinhagad Road (Rajaram Bridge)', area: 'Sinhagad Road', coordinates: { lat: 18.4906, lng: 73.8295 } },
  { id: 'baner', name: 'Baner (Balewadi Phata)', area: 'Baner', coordinates: { lat: 18.559, lng: 73.7868 } },
  { id: 'hadapsar', name: 'Hadapsar (Magarpatta)', area: 'Hadapsar', coordinates: { lat: 18.5089, lng: 73.9259 } },
];

interface SampleRoutePreset {
  fromMatch: string[];
  toMatch: string[];
  suggested: RouteOption;
  alternative: RouteOption;
}

const SAMPLE_ROUTE_PRESETS: SampleRoutePreset[] = [
  {
    fromMatch: ['kothrud', 'paud', 'karve'],
    toMatch: ['pune railway station', 'pune station', 'station', 'camp'],
    suggested: {
      id: 'kothrud-station-safer',
      label: 'Lower reported waterlogging risk',
      viaSummary: 'Via Karve Road → Deccan (JM Road) → Fergusson College Road → Bund Garden Road',
      estimatedMinutes: 32,
      distanceKm: 9.8,
      overallRisk: 'medium',
      hasHighRiskSpot: false,
      monitoredLocationIds: ['kothrud-depot', 'jm-road-deccan'],
      pathCoordinates: [
        [18.5046, 73.8165],
        [18.5074, 73.8245],
        [18.5162, 73.8412],
        [18.5236, 73.8411],
        [18.5295, 73.8565],
        [18.5289, 73.8744],
      ],
    },
    alternative: {
      id: 'kothrud-station-direct',
      label: 'Direct route (passes high-risk spot)',
      viaSummary: 'Via Karve Road → Lakdi Pul → Shivajinagar Underpass → RTO Chowk',
      estimatedMinutes: 27,
      distanceKm: 8.9,
      overallRisk: 'high',
      hasHighRiskSpot: true,
      warningMessage:
        'This route passes near Shivajinagar Underpass (High predicted risk). Avoid during heavy rainfall.',
      monitoredLocationIds: ['kothrud-depot', 'shivajinagar-underpass'],
      pathCoordinates: [
        [18.5046, 73.8165],
        [18.515, 73.838],
        [18.5306, 73.8482],
        [18.5308, 73.8615],
        [18.5289, 73.8744],
      ],
    },
  },
  {
    fromMatch: ['sinhagad', 'rajaram', 'dattawadi'],
    toMatch: ['deccan', 'shivajinagar', 'jm road'],
    suggested: {
      id: 'sinhagad-deccan-safer',
      label: 'Lower reported waterlogging risk',
      viaSummary: 'Via Rajaram Bridge → Karve Nagar → Nal Stop → Deccan Gymkhana',
      estimatedMinutes: 24,
      distanceKm: 6.4,
      overallRisk: 'low',
      hasHighRiskSpot: false,
      monitoredLocationIds: ['jm-road-deccan'],
      pathCoordinates: [
        [18.4906, 73.8295],
        [18.4965, 73.8215],
        [18.5064, 73.8292],
        [18.5162, 73.8412],
        [18.5196, 73.8415],
      ],
    },
    alternative: {
      id: 'sinhagad-deccan-direct',
      label: 'Direct route (passes high-risk spot)',
      viaSummary: 'Via Sinhagad Road → Dandekar Bridge → Tilak Road → Deccan',
      estimatedMinutes: 20,
      distanceKm: 5.5,
      overallRisk: 'high',
      hasHighRiskSpot: true,
      warningMessage:
        'Passes through Dandekar Bridge (High predicted risk). Runoff pooling may slow or block low lanes.',
      monitoredLocationIds: ['dandekar-bridge', 'jm-road-deccan'],
      pathCoordinates: [
        [18.4906, 73.8295],
        [18.4988, 73.837],
        [18.5042, 73.843],
        [18.5125, 73.8438],
        [18.5196, 73.8415],
      ],
    },
  },
  {
    fromMatch: ['baner', 'balewadi', 'shivajinagar'],
    toMatch: ['swargate', 'hadapsar', 'katraj'],
    suggested: {
      id: 'baner-swargate-safer',
      label: 'Lower reported waterlogging risk',
      viaSummary: 'Via University Circle → SB Road → Law College Road → Tilak Road → Swargate',
      estimatedMinutes: 36,
      distanceKm: 11.4,
      overallRisk: 'medium',
      hasHighRiskSpot: false,
      monitoredLocationIds: ['jm-road-deccan', 'swargate-junction'],
      pathCoordinates: [
        [18.559, 73.7868],
        [18.545, 73.821],
        [18.526, 73.8285],
        [18.515, 73.8365],
        [18.509, 73.851],
        [18.5018, 73.8636],
      ],
    },
    alternative: {
      id: 'baner-swargate-direct',
      label: 'Direct route (passes high-risk spot)',
      viaSummary: 'Via Ganeshkhind Road → Shivajinagar Underpass → Bajirao Road → Swargate',
      estimatedMinutes: 31,
      distanceKm: 10.6,
      overallRisk: 'high',
      hasHighRiskSpot: true,
      warningMessage:
        'Passes through Shivajinagar Underpass (High predicted risk). Use SB Road detour instead.',
      monitoredLocationIds: ['shivajinagar-underpass', 'swargate-junction'],
      pathCoordinates: [
        [18.559, 73.7868],
        [18.543, 73.829],
        [18.5306, 73.8482],
        [18.514, 73.855],
        [18.5018, 73.8636],
      ],
    },
  },
];

function findLandmarkCoordinates(query: string, fallback: [number, number]): [number, number] {
  const normalized = query.trim().toLowerCase();
  const match = PUNE_LANDMARKS.find(
    (item) =>
      normalized.includes(item.area.toLowerCase()) ||
      normalized.includes(item.name.toLowerCase()) ||
      item.name.toLowerCase().includes(normalized),
  );
  if (match) {
    return [match.coordinates.lat, match.coordinates.lng];
  }
  return fallback;
}

export function buildSampleRoutePlan(origin: string, destination: string): RoutePlanResult {
  const cleanOrigin = origin.trim();
  const cleanDest = destination.trim();
  const originLower = cleanOrigin.toLowerCase();
  const destLower = cleanDest.toLowerCase();

  const preset = SAMPLE_ROUTE_PRESETS.find((candidate) => {
    const forward =
      candidate.fromMatch.some((k) => originLower.includes(k)) &&
      candidate.toMatch.some((k) => destLower.includes(k));
    const reverse =
      candidate.toMatch.some((k) => originLower.includes(k)) &&
      candidate.fromMatch.some((k) => destLower.includes(k));
    return forward || reverse;
  });

  if (preset) {
    const isReverse =
      preset.toMatch.some((k) => originLower.includes(k)) &&
      preset.fromMatch.some((k) => destLower.includes(k));

    const reversePath = (coords: [number, number][]) => [...coords].reverse();

    return {
      originLabel: cleanOrigin,
      destinationLabel: cleanDest,
      suggestedRoute: isReverse
        ? { ...preset.suggested, pathCoordinates: reversePath(preset.suggested.pathCoordinates) }
        : preset.suggested,
      alternativeRoute: isReverse
        ? { ...preset.alternative, pathCoordinates: reversePath(preset.alternative.pathCoordinates) }
        : preset.alternative,
      generatedAt: SAMPLE_UPDATED_AT,
      source: 'sample',
    };
  }

  // Generic sample route between two Pune points avoiding high-risk monitored locations
  const startCoord = findLandmarkCoordinates(cleanOrigin, [18.5074, 73.8077]);
  const endCoord = findLandmarkCoordinates(cleanDest, [18.5289, 73.8744]);
  const midSafeLat = (startCoord[0] + endCoord[0]) / 2 + 0.004;
  const midSafeLng = (startCoord[1] + endCoord[1]) / 2 - 0.004;

  const isNearShivajinagar =
    originLower.includes('shivaji') ||
    destLower.includes('shivaji') ||
    originLower.includes('station') ||
    destLower.includes('station');

  const riskySpot = isNearShivajinagar ? SAMPLE_MONITORED_LOCATIONS[0] : SAMPLE_MONITORED_LOCATIONS[1];

  return {
    originLabel: cleanOrigin,
    destinationLabel: cleanDest,
    suggestedRoute: {
      id: 'sample-safer-custom',
      label: 'Lower reported waterlogging risk',
      viaSummary: `Detour corridor avoiding ${riskySpot.name} via Deccan & elevated arterial roads`,
      estimatedMinutes: 28,
      distanceKm: 8.2,
      overallRisk: 'medium',
      hasHighRiskSpot: false,
      monitoredLocationIds: ['jm-road-deccan'],
      pathCoordinates: [
        startCoord,
        [18.5196, 73.8415],
        [midSafeLat, midSafeLng],
        endCoord,
      ],
    },
    alternativeRoute: {
      id: 'sample-alt-custom',
      label: 'Direct route (passes high-risk spot)',
      viaSummary: `Shortest alignment passing near ${riskySpot.name}`,
      estimatedMinutes: 23,
      distanceKm: 7.1,
      overallRisk: 'high',
      hasHighRiskSpot: true,
      warningMessage: `Passes near ${riskySpot.name} (${riskySpot.predictedRisk.toUpperCase()} predicted risk). Avoid if heavy rain continues.`,
      monitoredLocationIds: [riskySpot.id],
      pathCoordinates: [
        startCoord,
        [riskySpot.coordinates.lat, riskySpot.coordinates.lng],
        endCoord,
      ],
    },
    generatedAt: SAMPLE_UPDATED_AT,
    source: 'sample',
  };
}
