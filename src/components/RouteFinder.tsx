import { useCallback, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  Clock,
  Navigation,
  Route as RouteIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { jalpathService } from '../services/jalpathService';
import { routingService } from '../services/routingService';
import type { Coordinates, RouteOption, RoutePlanResult } from '../types/jalpath';
import { formatRelativeOrClockTime } from '../utils/risk';
import { DataSourceNote } from './DataSourceNote';
import { LocationInput } from './LocationInput';
import { PuneMap, type MapRouteLayer } from './PuneMap';
import { RiskBadge } from './RiskBadge';
import { ErrorState, LoadingState } from './StateViews';

const QUICK_TRIPS: {
  origin: string;
  originCoords: Coordinates;
  destination: string;
  destinationCoords: Coordinates;
}[] = [
  {
    origin: 'Kothrud (Karve Statue)',
    originCoords: { lat: 18.5046, lng: 73.8165 },
    destination: 'Pune Railway Station',
    destinationCoords: { lat: 18.5289, lng: 73.8744 },
  },
  {
    origin: 'Sinhagad Road (Rajaram Bridge)',
    originCoords: { lat: 18.4906, lng: 73.8295 },
    destination: 'Deccan Gymkhana',
    destinationCoords: { lat: 18.5162, lng: 73.8412 },
  },
  {
    origin: 'Baner (Balewadi Phata)',
    originCoords: { lat: 18.559, lng: 73.7868 },
    destination: 'Swargate Bus Stand',
    destinationCoords: { lat: 18.5018, lng: 73.8636 },
  },
];

function getRiskWordLabel(risk: RouteOption['overallRisk']): string {
  if (risk === 'low') return 'Lower waterlogging risk';
  if (risk === 'medium') return 'Medium waterlogging risk';
  return 'Higher waterlogging risk';
}

interface RouteFinderProps {
  initialOrigin?: string;
  initialDestination?: string;
  compactHeader?: boolean;
}

export function RouteFinder({
  initialOrigin = '',
  initialDestination = '',
  compactHeader = false,
}: RouteFinderProps) {
  const [origin, setOrigin] = useState(initialOrigin);
  const [destination, setDestination] = useState(initialDestination);
  const [originCoords, setOriginCoords] = useState<Coordinates | null>(null);
  const [destinationCoords, setDestinationCoords] = useState<Coordinates | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isPlanning, setIsPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [routeResult, setRouteResult] = useState<RoutePlanResult | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');

  const locationsState = useAsyncResource(
    useCallback(() => jalpathService.getMonitoredLocations('all'), []),
  );

  const monitoredLocations = useMemo(() => locationsState.data ?? [], [locationsState.data]);

  const runRouteSearch = async (
    fromText: string,
    toText: string,
    fromCoords?: Coordinates | null,
    toCoords?: Coordinates | null,
  ) => {
    const trimmedFrom = fromText.trim();
    const trimmedTo = toText.trim();

    if (!trimmedFrom || !trimmedTo) {
      setFormError('Please enter both a starting point and a destination.');
      return;
    }

    if (trimmedFrom.toLowerCase() === trimmedTo.toLowerCase()) {
      setFormError('Starting point and destination must be different.');
      return;
    }

    setFormError(null);
    setLocationError(null);
    setPlanError(null);
    setIsPlanning(true);

    try {
      const response = await routingService.planRoutes(trimmedFrom, trimmedTo, {
        originCoords: fromCoords ?? originCoords,
        destinationCoords: toCoords ?? destinationCoords,
      });
      setRouteResult(response.data);
      setSelectedRouteId(
        response.data.recommendedRouteId || response.data.routes[0]?.id || '',
      );
    } catch (err: unknown) {
      setPlanError(
        err instanceof Error ? err.message : 'Unable to find routes right now. Please try again.',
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
    setOriginCoords(destinationCoords);
    setDestinationCoords(originCoords);
    setFormError(null);
  };

  const handlePresetClick = (trip: (typeof QUICK_TRIPS)[number]) => {
    setOrigin(trip.origin);
    setDestination(trip.destination);
    setOriginCoords(trip.originCoords);
    setDestinationCoords(trip.destinationCoords);
    void runRouteSearch(trip.origin, trip.destination, trip.originCoords, trip.destinationCoords);
  };

  const selectedRoute = useMemo(() => {
    if (!routeResult) return null;
    return (
      routeResult.routes.find((r) => r.id === selectedRouteId) ??
      routeResult.routes[0] ??
      null
    );
  }, [routeResult, selectedRouteId]);

  const mapRoutes = useMemo<MapRouteLayer[]>(() => {
    if (!routeResult) return [];
    return routeResult.routes.map((route, idx) => ({
      id: route.id,
      path: route.pathCoordinates,
      risk: route.overallRisk,
      isSelected: route.id === selectedRoute?.id,
      label: `Route ${idx + 1}: ${route.title} (${route.estimatedMinutes} min)`,
    }));
  }, [routeResult, selectedRoute]);

  const routeLocations = useMemo(() => {
    if (!routeResult) return monitoredLocations;
    const ids = new Set(routeResult.routes.flatMap((r) => r.monitoredLocationIds));
    const related = monitoredLocations.filter((loc) => ids.has(loc.id));
    return related.length > 0 ? related : monitoredLocations;
  }, [routeResult, monitoredLocations]);

  const getLocationsForOption = (option: RouteOption) =>
    monitoredLocations.filter((loc) => option.monitoredLocationIds.includes(loc.id));

  const startCoord = selectedRoute?.pathCoordinates[0];
  const endCoord =
    selectedRoute?.pathCoordinates[selectedRoute.pathCoordinates.length - 1];

  return (
    <section
      aria-labelledby="route-finder-heading"
      className="rounded-lg border border-slate-200 bg-white p-4 transition-colors sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="route-finder-heading"
            className={`${compactHeader ? 'text-lg' : 'text-xl'} font-bold tracking-tight text-slate-900 dark:text-white`}
          >
            Find a Route
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Compare available routes by travel time and predicted waterlogging risk.
          </p>
        </div>
        <DataSourceNote source={routeResult?.source ?? locationsState.source} />
      </div>

      {/* Route Search Form */}
      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end">
          <LocationInput
            label="Starting Point"
            value={origin}
            onChange={setOrigin}
            onSelectCoordinates={setOriginCoords}
            placeholder="e.g. Kothrud, Baner, Sinhagad Road"
            allowCurrentLocation
            onCurrentLocationError={setLocationError}
          />

          <div className="flex justify-center md:pb-0.5">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap starting point and destination"
              title="Swap locations"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ArrowUpDown className="h-4 w-4" />
            </button>
          </div>

          <LocationInput
            label="Destination"
            value={destination}
            onChange={setDestination}
            onSelectCoordinates={setDestinationCoords}
            placeholder="e.g. Pune Railway Station, Swargate"
          />
        </div>

        {(formError || locationError) && (
          <p className="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
            {formError || locationError}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 dark:text-slate-400">Quick Pune trips:</span>
            {QUICK_TRIPS.map((trip) => (
              <button
                key={`${trip.origin}-${trip.destination}`}
                type="button"
                onClick={() => handlePresetClick(trip)}
                className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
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
            {isPlanning ? 'Finding routes...' : 'Find Routes'}
          </button>
        </div>
      </form>

      {isPlanning && (
        <div className="mt-5">
          <LoadingState label="Checking available routes and monitored road risk..." />
        </div>
      )}

      {planError && (
        <div className="mt-5">
          <ErrorState
            message={planError}
            onRetry={() => void runRouteSearch(origin, destination)}
          />
        </div>
      )}

      {/* Multi-Route Comparison + Interactive Map */}
      {routeResult && !isPlanning && (
        <div className="mt-6 space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
          {(routeResult.coverageNotice || routeResult.providerNote) && (
            <div className="space-y-1 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              {routeResult.coverageNotice && <p>{routeResult.coverageNotice}</p>}
              {routeResult.providerNote && (
                <p className="font-medium text-slate-700 dark:text-slate-200">
                  {routeResult.providerNote}
                </p>
              )}
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Route Cards List */}
            <div className="space-y-3 lg:col-span-5">
              {routeResult.routes.map((route, index) => {
                const isSelected = route.id === selectedRoute?.id;
                const spots = getLocationsForOption(route);

                return (
                  <article
                    key={route.id}
                    onClick={() => setSelectedRouteId(route.id)}
                    className={`cursor-pointer rounded-lg border p-4 transition-colors ${
                      isSelected
                        ? 'border-2 border-teal-700 bg-teal-50/30 dark:border-teal-500 dark:bg-teal-950/25'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                          Route {index + 1}
                        </span>
                        {route.isRecommended && (
                          <span className="inline-flex items-center gap-1 rounded bg-teal-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                            Recommended
                          </span>
                        )}
                      </div>
                      <RiskBadge level={route.overallRisk} />
                    </div>

                    <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                      {route.title}
                    </h3>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-700 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {route.estimatedMinutes} min
                      </span>
                      <span>{route.distanceKm} km</span>
                      <span>{getRiskWordLabel(route.overallRisk)}</span>
                    </div>

                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                      {route.highRiskCount > 0
                        ? `Passes near ${route.highRiskCount} monitored high-risk ${
                            route.highRiskCount === 1 ? 'location' : 'locations'
                          }.`
                        : route.monitoredRiskCount > 0
                          ? `Avoids monitored high-risk locations (${route.monitoredRiskCount} monitored spot near route).`
                          : 'Avoids all currently monitored high-risk locations.'}
                    </p>

                    <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300">
                      {route.recommendationReason}
                    </p>

                    {route.warningMessage && (
                      <div
                        className="mt-2.5 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-900 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200"
                        role="alert"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700 dark:text-red-400" />
                        <span>{route.warningMessage}</span>
                      </div>
                    )}

                    {/* Smoothly expandable overview when selected */}
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                        isSelected ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="mt-3 space-y-2 border-t border-slate-200/80 pt-3 text-xs dark:border-slate-800">
                          <p className="text-slate-700 dark:text-slate-300">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              Corridor:{' '}
                            </span>
                            {route.viaSummary}
                          </p>
                          {spots.length > 0 && (
                            <ul className="space-y-1">
                              {spots.map((loc) => (
                                <li
                                  key={loc.id}
                                  className="flex items-center justify-between gap-2"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Link
                                    to={`/locations/${loc.id}`}
                                    className="font-medium text-teal-700 hover:underline dark:text-teal-400"
                                  >
                                    {loc.name}
                                  </Link>
                                  <RiskBadge level={loc.predictedRisk} />
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRouteId(route.id);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'bg-teal-700 text-white'
                            : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Selected
                          </>
                        ) : (
                          'Select route'
                        )}
                      </button>

                      {routeResult.source === 'sample' && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Sample estimate
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}

              <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Updated {formatRelativeOrClockTime(routeResult.generatedAt)}
              </p>
            </div>

            {/* Interactive Multi-Route Map */}
            <div className="space-y-2.5 lg:col-span-7">
              {selectedRoute && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                    <RouteIcon className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                    {selectedRoute.title}
                  </span>
                  <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                    {selectedRoute.estimatedMinutes} min · {selectedRoute.distanceKm} km
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                  <span className="inline-block h-1 w-5 rounded bg-teal-700" />
                  Selected route
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-slate-500" />
                  Lower/medium alternative
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-red-500" />
                  Higher-risk alternative
                </span>
              </div>

              <PuneMap
                locations={routeLocations}
                routes={mapRoutes}
                onSelectRoute={(routeId) => setSelectedRouteId(routeId)}
                originMarker={
                  startCoord ? { coords: startCoord, label: routeResult.originLabel } : undefined
                }
                destinationMarker={
                  endCoord ? { coords: endCoord, label: routeResult.destinationLabel } : undefined
                }
                fitToBounds
                className="h-[340px] w-full sm:h-[430px] lg:h-[500px]"
                ariaLabel="Interactive route comparison map for Pune"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any route card or line on the map to compare routes.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
