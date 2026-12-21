import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlaskConical, RotateCcw, Route as RouteIcon } from 'lucide-react';
import { useAppPreferences, type DemoSettings } from '../context/AppPreferencesContext';
import { PuneMap, type MapRouteLayer } from '../components/PuneMap';
import { RiskBadge } from '../components/RiskBadge';
import { jalpathService } from '../services/jalpathService';
import { routingService } from '../services/routingService';
import type {
  Coordinates,
  DemoPredictionBatch,
  DemoScenario,
  MonitoredLocation,
  RoutePlanResult,
} from '../types/jalpath';

function mapDemoLocations(batch: DemoPredictionBatch): MonitoredLocation[] {
  return batch.locations.map(({ location, prediction }) => ({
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
  }));
}

export function DemoPage() {
  const { operationMode, setOperationMode, demoSettings, setDemoSettings } =
    useAppPreferences();
  const [scenarios, setScenarios] = useState<DemoScenario[]>([]);
  const [batch, setBatch] = useState<DemoPredictionBatch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedLocationId, setSelectedLocationId] = useState<string>(
    demoSettings.locationId,
  );
  const [routePlan, setRoutePlan] = useState<RoutePlanResult | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [technicalOpen, setTechnicalOpen] = useState(false);

  useEffect(() => {
    if (operationMode !== 'demo') setOperationMode('demo');
  }, [operationMode, setOperationMode]);

  const loadPrediction = useCallback(
    async (settings: DemoSettings) => {
      setError(null);
      try {
        const result = await jalpathService.getDemoPredictions({
          scenarioId: settings.scenarioId,
          locationId: null,
          rainfallIntensityMmHr: settings.rainfallIntensityMmHr,
          durationMinutes: settings.durationMinutes,
          drainageScale: settings.drainageScale,
          terrainSlopeDeg: settings.terrainSlopeDeg,
          elevationM: settings.elevationM,
          catchmentScale: settings.catchmentScale,
          lowPointScale: settings.lowPointScale,
        });
        setBatch(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not run the demonstration.');
      }
    },
    [],
  );

  useEffect(() => {
    void jalpathService
      .getDemoScenarios()
      .then(setScenarios)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Could not load demonstration scenarios.'),
      );
    void loadPrediction(demoSettings);
  }, []);

  const applySettings = (patch: Partial<DemoSettings>) => {
    const next = { ...demoSettings, ...patch };
    setDemoSettings(next);
    if (patch.locationId !== undefined) setSelectedLocationId(patch.locationId);
    void loadPrediction(next);
  };

  const selectScenario = (scenario: DemoScenario) => {
    applySettings({
      scenarioId: scenario.id,
      rainfallIntensityMmHr: scenario.rainfall_intensity_mm_hr,
      durationMinutes: scenario.duration_minutes,
      drainageScale: scenario.drainage_scale,
      terrainSlopeDeg: scenario.terrain_slope_deg,
      elevationM: scenario.elevation_m,
      catchmentScale: scenario.catchment_scale,
      lowPointScale: scenario.low_point_scale,
    });
  };

  const resetDemo = () => {
    const normal = scenarios.find((item) => item.id === 'normal');
    if (normal) selectScenario(normal);
  };

  const locations = useMemo(
    () => (batch ? mapDemoLocations(batch) : []),
    [batch],
  );
  const selectedLocation = useMemo(
    () =>
      locations.find((item) => item.id === selectedLocationId) ??
      locations[0] ??
      null,
    [locations, selectedLocationId],
  );

  useEffect(() => {
    if (!selectedLocationId && locations[0]) {
      setSelectedLocationId(locations[0].id);
    }
  }, [locations, selectedLocationId]);

  const runDemoRoute = async () => {
    setError(null);
    try {
      const origin: Coordinates = { lat: 18.5074, lng: 73.8077 };
      const destination: Coordinates = { lat: 18.5289, lng: 73.8744 };
      const result = await routingService.planDemoRoutes(
        'Kothrud',
        'Pune Railway Station',
        origin,
        destination,
      );
      setRoutePlan(result.data);
      setSelectedRouteId(
        result.data.recommendedRouteId || result.data.routes[0]?.id || '',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not calculate demonstration routes.');
    }
  };

  const mapRoutes = useMemo<MapRouteLayer[]>(() => {
    if (!routePlan) return [];
    return routePlan.routes.map((route) => ({
      id: route.id,
      path: route.pathCoordinates,
      risk: route.overallRisk,
      isSelected: route.id === selectedRouteId,
      label: `${route.title}: ${route.estimatedMinutes} min`,
    }));
  }, [routePlan, selectedRouteId]);

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-amber-700 dark:text-amber-400" />
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Demonstration Mode</h1>
              <p className="mt-0.5 text-xs font-bold uppercase tracking-wide text-amber-900 dark:text-amber-300">
                DEMONSTRATION DATA — NOT LIVE CONDITIONS
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetDemo}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset scenario
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400" htmlFor="demo-scenario">
              Predefined scenario
            </label>
            <select
              id="demo-scenario"
              value={demoSettings.scenarioId}
              onChange={(event) => {
                const scenario = scenarios.find((item) => item.id === event.target.value);
                if (scenario) selectScenario(scenario);
              }}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {scenarios.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>{scenario.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400" htmlFor="demo-location">
              Monitored location
            </label>
            <select
              id="demo-location"
              value={selectedLocation?.id ?? ''}
              onChange={(event) => applySettings({ locationId: event.target.value })}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {locations.map((location) => (
                <option key={location.id} value={location.id}>{location.name}</option>
              ))}
            </select>
          </div>

          {([
            ['rainfallIntensityMmHr', 'Rainfall intensity', 'mm/hr', 0, 300, 1],
            ['durationMinutes', 'Rainfall duration', 'minutes', 10, 360, 5],
            ['drainageScale', 'Drainage capacity scale', '× baseline', 0.1, 3, 0.05],
            ['terrainSlopeDeg', 'Terrain/drain slope', 'degrees', 0, 45, 0.1],
            ['catchmentScale', 'Catchment scale', '× baseline', 0.1, 3, 0.05],
            ['lowPointScale', 'Low-point area scale', '× baseline', 0.1, 3, 0.05],
          ] as const).map(([key, label, unit, min, max, step]) => (
            <div key={key}>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`demo-${key}`} className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</label>
                <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                  {demoSettings[key]} {unit}
                </span>
              </div>
              <input
                id={`demo-${key}`}
                type="range"
                min={min}
                max={max}
                step={step}
                value={demoSettings[key]}
                onChange={(event) => applySettings({ [key]: Number(event.target.value) } as Partial<DemoSettings>)}
                className="mt-2 w-full accent-teal-700"
              />
            </div>
          ))}

          <div>
            <label htmlFor="demo-elevation" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Elevation (m)
            </label>
            <input
              id="demo-elevation"
              type="number"
              min={-500}
              max={5000}
              value={demoSettings.elevationM ?? ''}
              placeholder="Not supplied"
              onChange={(event) => applySettings({
                elevationM: event.target.value === '' ? null : Number(event.target.value),
              })}
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </section>

        <div className="space-y-4">
          {selectedLocation && (
            <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Selected result</p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{selectedLocation.name}</h2>
                </div>
                <RiskBadge level={selectedLocation.predictedRisk} prefix="Predicted" />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-md bg-slate-50 p-3 dark:bg-slate-800/70">
                  <p className="text-xs text-slate-500">Scenario</p>
                  <p className="mt-1 text-sm font-semibold">{batch?.scenario_label}</p>
                </div>
                <div className="rounded-md bg-slate-50 p-3 dark:bg-slate-800/70">
                  <p className="text-xs text-slate-500">Rainfall</p>
                  <p className="mt-1 font-mono text-sm font-semibold">{batch?.rainfall_intensity_mm_hr} mm/hr · {batch?.duration_minutes} min</p>
                </div>
                <div className="rounded-md bg-slate-50 p-3 dark:bg-slate-800/70">
                  <p className="text-xs text-slate-500">Estimated accumulation</p>
                  <p className="mt-1 font-mono text-sm font-semibold">
                    {selectedLocation.predictedDepthCm !== null && selectedLocation.predictedDepthCm !== undefined
                      ? `${selectedLocation.predictedDepthCm.toFixed(1)} cm`
                      : 'Unavailable'}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">{selectedLocation.roadCondition}</p>
            </section>
          )}

          <PuneMap
            locations={locations}
            selectedLocationId={selectedLocation?.id ?? null}
            onSelectLocation={(location) => {
              setSelectedLocationId(location.id);
              applySettings({ locationId: location.id });
            }}
            fitToBounds
            className="h-[380px] w-full"
            ariaLabel="Demonstration waterlogging risk map"
          />

          <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                  <RouteIcon className="h-4 w-4" />
                  Route alternatives
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Uses live route geometry with synthetic demonstration risk predictions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runDemoRoute()}
                className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Compare Kothrud → Pune Station
              </button>
            </div>

            {routePlan && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {routePlan.routes.map((route) => (
                  <button
                    key={route.id}
                    type="button"
                    onClick={() => setSelectedRouteId(route.id)}
                    className={`rounded-md border p-3 text-left ${
                      route.id === selectedRouteId
                        ? 'border-teal-700 bg-teal-50 dark:border-teal-500 dark:bg-teal-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{route.title}</span>
                      <RiskBadge level={route.overallRisk} />
                    </div>
                    <p className="mt-2 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {route.distanceKm} km · {route.estimatedMinutes} min
                    </p>
                  </button>
                ))}
              </div>
            )}

            {routePlan && mapRoutes.length > 0 && (
              <PuneMap
                locations={locations}
                routes={mapRoutes}
                onSelectRoute={setSelectedRouteId}
                fitToBounds
                className="mt-4 h-[360px] w-full"
                ariaLabel="Demonstration route comparison map"
              />
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              aria-expanded={technicalOpen}
              onClick={() => setTechnicalOpen((open) => !open)}
              className="text-sm font-semibold text-teal-700 dark:text-teal-400"
            >
              {technicalOpen ? 'Hide' : 'Show'} technical methodology
            </button>
            {technicalOpen && (
              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {batch?.technical_note ??
                  'The demonstration uses the existing Rational Method and drainage capacity calculations.'}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
