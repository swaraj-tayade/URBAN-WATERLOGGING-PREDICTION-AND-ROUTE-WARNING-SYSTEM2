import { useCallback, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Clock,
  Navigation,
  Route as RouteIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataSourceNote } from '../components/DataSourceNote';
import { PuneMap, type MapRouteLayer } from '../components/PuneMap';
import { RiskBadge } from '../components/RiskBadge';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { jalpathService } from '../services/jalpathService';
import { PUNE_LANDMARKS } from '../services/mockData';
import type { RouteOption, RoutePlanResult } from '../types/jalpath';
import { formatRelativeOrClockTime } from '../utils/risk';

const QUICK_CORRIDORS = [
  { origin: 'Kothrud (Karve Statue)', destination: 'Pune Railway Station' },
  { origin: 'Sinhagad Road (Rajaram Bridge)', destination: 'Deccan Gymkhana' },
  { origin: 'Baner (Balewadi Phata)', destination: 'Swargate Bus Stand' },
];

export function PlanRoutePage() {
  const [origin, setOrigin] = useState('Kothrud (Karve Statue)');
  const [destination, setDestination] = useState('Pune Railway Station');
  const [formError, setFormError] = useState<string | null>(null);
  const [isPlanning, setIsPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [routeResult, setRouteResult] = useState<RoutePlanResult | null>(null);
  const [showAlternativeOnMap, setShowAlternativeOnMap] = useState(true);

  const locationsState = useAsyncResource(
    useCallback(() => jalpathService.getMonitoredLocations('all'), []),
  );

  const monitoredLocations = useMemo(() => locationsState.data ?? [], [locationsState.data]);

  const runRouteSearch = async (fromText: string, toText: string) => {
    const trimmedFrom = fromText.trim();
    const trimmedTo = toText.trim();

    if (!trimmedFrom || !trimmedTo) {
      setFormError('Please enter both a starting location and a destination.');
      return;
    }

    if (trimmedFrom.toLowerCase() === trimmedTo.toLowerCase()) {
      setFormError('Starting location and destination must be different.');
      return;
    }

    setFormError(null);
    setPlanError(null);
    setIsPlanning(true);

    try {
      const response = await jalpathService.planSaferRoute(trimmedFrom, trimmedTo);
      setRouteResult(response.data);
    } catch (err: unknown) {
      setPlanError(
        err instanceof Error ? err.message : 'Unable to generate route recommendation.',
      );
    } finally {
      setIsPlanning(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void runRouteSearch(origin, destination);
  };

  const handleSwap = () => {
    setOrigin(destination);
    setDestination(origin);
    setFormError(null);
  };

  const handlePresetClick = (from: string, to: string) => {
    setOrigin(from);
    setDestination(to);
    void runRouteSearch(from, to);
  };

  const mapRoutes = useMemo<MapRouteLayer[]>(() => {
    if (!routeResult) return [];
    const layers: MapRouteLayer[] = [
      {
        path: routeResult.suggestedRoute.pathCoordinates,
        variant: 'primary',
        label: `${routeResult.suggestedRoute.label} (${routeResult.suggestedRoute.estimatedMinutes} min)`,
      },
    ];
    if (showAlternativeOnMap && routeResult.alternativeRoute) {
      layers.push({
        path: routeResult.alternativeRoute.pathCoordinates,
        variant: 'alternative',
        label: `${routeResult.alternativeRoute.label} (${routeResult.alternativeRoute.estimatedMinutes} min)`,
      });
    }
    return layers;
  }, [routeResult, showAlternativeOnMap]);

  const routeLocations = useMemo(() => {
    if (!routeResult) return monitoredLocations;
    const ids = new Set([
      ...routeResult.suggestedRoute.monitoredLocationIds,
      ...(routeResult.alternativeRoute?.monitoredLocationIds ?? []),
    ]);
    const related = monitoredLocations.filter((loc) => ids.has(loc.id));
    return related.length > 0 ? related : monitoredLocations;
  }, [routeResult, monitoredLocations]);

  const getLocationsForOption = (option: RouteOption) =>
    monitoredLocations.filter((loc) => option.monitoredLocationIds.includes(loc.id));

  const startCoord = routeResult?.suggestedRoute.pathCoordinates[0];
  const endCoord =
    routeResult?.suggestedRoute.pathCoordinates[
      routeResult.suggestedRoute.pathCoordinates.length - 1
    ];

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Plan a Safer Route
          </h1>
          <DataSourceNote source={routeResult?.source ?? locationsState.source} />
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Compare routes in Pune and prioritise paths with lower reported waterlogging risk.
        </p>
      </div>

      {/* Route Form */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end">
            <div>
              <label
                htmlFor="origin-input"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Starting location
              </label>
              <input
                id="origin-input"
                list="pune-landmarks-list"
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="e.g. Kothrud, Baner, Sinhagad Road"
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
              />
            </div>

            <div className="flex justify-center md:pb-0.5">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap starting location and destination"
                title="Swap locations"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              >
                <ArrowUpDown className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label
                htmlFor="destination-input"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Destination
              </label>
              <input
                id="destination-input"
                list="pune-landmarks-list"
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g. Pune Railway Station, Swargate"
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
              />
            </div>
          </div>

          <datalist id="pune-landmarks-list">
            {PUNE_LANDMARKS.map((landmark) => (
              <option key={landmark.id} value={landmark.name} />
            ))}
          </datalist>

          {formError && (
            <p className="text-sm font-medium text-red-700" role="alert">
              {formError}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500">Sample trips:</span>
              {QUICK_CORRIDORS.map((trip) => (
                <button
                  key={`${trip.origin}-${trip.destination}`}
                  type="button"
                  onClick={() => handlePresetClick(trip.origin, trip.destination)}
                  className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {trip.origin.split(' ')[0]} → {trip.destination.split(' ')[0]}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={isPlanning}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              <Navigation className="h-4 w-4" />
              {isPlanning ? 'Checking routes...' : 'Find Safer Route'}
            </button>
          </div>
        </form>
      </section>

      {isPlanning && <LoadingState label="Checking monitored road risk along your route..." />}
      {planError && (
        <ErrorState
          message={planError}
          onRetry={() => void runRouteSearch(origin, destination)}
        />
      )}

      {/* Route Results & Map */}
      {routeResult && !isPlanning && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {routeResult.source === 'sample' && (
              <div className="rounded-md border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs text-slate-700">
                Sample route guidance for demonstration. Routing avoids monitored high-risk spots;
                travel times are sample estimates.
              </div>
            )}

            {/* Suggested Route */}
            <article className="rounded-lg border-2 border-teal-700 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-teal-800">
                  <RouteIcon className="h-3.5 w-3.5" />
                  Suggested Route
                </span>
                <RiskBadge level={routeResult.suggestedRoute.overallRisk} prefix="Route risk" />
              </div>

              <h2 className="mt-2 text-base font-bold text-slate-900">
                {routeResult.suggestedRoute.label}
              </h2>
              <p className="mt-1 text-sm text-slate-700">
                {routeResult.suggestedRoute.viaSummary}
              </p>

              <div className="mt-3 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-sm text-slate-700">
                <span>
                  <strong className="font-semibold text-slate-900">
                    ~{routeResult.suggestedRoute.estimatedMinutes} min
                  </strong>{' '}
                  <span className="text-xs text-slate-500">(sample est.)</span>
                </span>
                <span>
                  <strong className="font-semibold text-slate-900">
                    {routeResult.suggestedRoute.distanceKm} km
                  </strong>
                </span>
              </div>

              {getLocationsForOption(routeResult.suggestedRoute).length > 0 && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-slate-600">
                    Monitored locations along this route:
                  </p>
                  <ul className="mt-1.5 space-y-1.5">
                    {getLocationsForOption(routeResult.suggestedRoute).map((loc) => (
                      <li key={loc.id} className="flex items-center justify-between gap-2 text-xs">
                        <Link
                          to={`/locations/${loc.id}`}
                          className="font-medium text-teal-800 hover:underline"
                        >
                          {loc.name}
                        </Link>
                        <RiskBadge level={loc.predictedRisk} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>

            {/* Alternative Route */}
            {routeResult.alternativeRoute && (
              <article className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Alternative Route
                  </span>
                  <RiskBadge level={routeResult.alternativeRoute.overallRisk} prefix="Route risk" />
                </div>

                <h3 className="mt-2 text-sm font-semibold text-slate-900">
                  {routeResult.alternativeRoute.label}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {routeResult.alternativeRoute.viaSummary}
                </p>

                {routeResult.alternativeRoute.hasHighRiskSpot &&
                  routeResult.alternativeRoute.warningMessage && (
                    <div
                      className="mt-3 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-900"
                      role="alert"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                      <span>{routeResult.alternativeRoute.warningMessage}</span>
                    </div>
                  )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <span>
                    ~{routeResult.alternativeRoute.estimatedMinutes} min ·{' '}
                    {routeResult.alternativeRoute.distanceKm} km (sample est.)
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={showAlternativeOnMap}
                      onChange={(e) => setShowAlternativeOnMap(e.target.checked)}
                      className="h-3.5 w-3.5 accent-teal-700"
                    />
                    Show on map
                  </label>
                </div>

                {getLocationsForOption(routeResult.alternativeRoute).length > 0 && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <p className="text-xs font-semibold text-slate-600">
                      Risky monitored spots on alternative route:
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {getLocationsForOption(routeResult.alternativeRoute).map((loc) => (
                        <li
                          key={loc.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <Link
                            to={`/locations/${loc.id}`}
                            className="font-medium text-slate-800 hover:text-teal-700 hover:underline"
                          >
                            {loc.name}
                          </Link>
                          <RiskBadge level={loc.predictedRisk} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            )}

            <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              Risk snapshot updated {formatRelativeOrClockTime(routeResult.generatedAt)}
            </p>
          </div>

          {/* Route Map */}
          <div className="space-y-2.5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <span className="inline-block h-1 w-5 rounded bg-teal-700" />
                Suggested (lower risk)
              </span>
              {showAlternativeOnMap && routeResult.alternativeRoute && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-red-600" />
                  Alternative (passes high-risk spot)
                </span>
              )}
            </div>

            <PuneMap
              locations={routeLocations}
              routes={mapRoutes}
              originMarker={
                startCoord ? { coords: startCoord, label: routeResult.originLabel } : undefined
              }
              destinationMarker={
                endCoord ? { coords: endCoord, label: routeResult.destinationLabel } : undefined
              }
              fitToBounds
              className="h-[380px] w-full sm:h-[460px] lg:h-[520px]"
              ariaLabel="Suggested route and monitored Pune waterlogging locations"
            />
          </div>
        </div>
      )}

      {/* Initial guidance before user searches */}
      {!routeResult && !isPlanning && !planError && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
            <h2 className="text-base font-semibold text-slate-900">How JalPath checks routes</h2>
            <p className="mt-2 text-sm text-slate-600">
              Enter your starting point and destination above, or pick a sample Pune trip to view
              routes that avoid monitored high-risk waterlogging spots.
            </p>
            <p className="mt-3 text-xs text-slate-500">
              Routes prioritise avoiding high-risk monitored locations, but unmonitored streets can
              still experience rain puddles during heavy spells.
            </p>
          </div>
          <div className="lg:col-span-7">
            <PuneMap
              locations={monitoredLocations}
              fitToBounds={monitoredLocations.length > 1}
              className="h-[340px] w-full sm:h-[400px]"
              ariaLabel="Pune monitored locations overview map"
            />
          </div>
        </div>
      )}
    </div>
  );
}
