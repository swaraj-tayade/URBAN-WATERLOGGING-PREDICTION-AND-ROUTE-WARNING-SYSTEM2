import { useCallback, useMemo, useState } from 'react';
import { ArrowRight, Clock, Navigation, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataSourceNote } from '../components/DataSourceNote';
import { PuneMap } from '../components/PuneMap';
import { RiskBadge } from '../components/RiskBadge';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { jalpathService } from '../services/jalpathService';
import type { MonitoredLocation, RiskLevel } from '../types/jalpath';
import { formatRelativeOrClockTime, RISK_TOKENS } from '../utils/risk';

type RiskFilter = 'all' | RiskLevel;

const FILTER_OPTIONS: { value: RiskFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'high', label: 'High risk' },
  { value: 'medium', label: 'Medium risk' },
  { value: 'low', label: 'Low risk' },
];

export function RiskMapPage() {
  const [filter, setFilter] = useState<RiskFilter>('all');
  const [selectedLocation, setSelectedLocation] = useState<MonitoredLocation | null>(null);

  const {
    data: allLocations,
    source,
    isLoading,
    error,
    reload,
  } = useAsyncResource(useCallback(() => jalpathService.getMonitoredLocations('all'), []));

  const filteredLocations = useMemo(() => {
    if (!allLocations) return [];
    if (filter === 'all') return allLocations;
    return allLocations.filter((loc) => loc.predictedRisk === filter);
  }, [allLocations, filter]);

  const counts = useMemo(() => {
    const items = allLocations ?? [];
    return {
      all: items.length,
      high: items.filter((l) => l.predictedRisk === 'high').length,
      medium: items.filter((l) => l.predictedRisk === 'medium').length,
      low: items.filter((l) => l.predictedRisk === 'low').length,
    };
  }, [allLocations]);

  const activePanelLocation = useMemo(() => {
    if (!selectedLocation) return null;
    const stillVisible = filteredLocations.some((l) => l.id === selectedLocation.id);
    return stillVisible ? selectedLocation : null;
  }, [selectedLocation, filteredLocations]);

  if (isLoading) {
    return <LoadingState label="Loading Pune risk map..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Pune Risk Map
            </h1>
            <DataSourceNote source={source} />
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Select a monitored marker to inspect predicted waterlogging status.
          </p>
        </div>

        <Link
          to="/route"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
        >
          <Navigation className="h-4 w-4" />
          Plan Route
        </Link>
      </div>

      {/* Filters & Legend */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 transition-colors sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter locations by risk">
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                aria-pressed={active}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {option.label} ({counts[option.value]})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          {(['low', 'medium', 'high'] as RiskLevel[]).map((level) => (
            <span key={level} className="inline-flex items-center gap-1.5">
              <span
                className={`h-2.5 w-2.5 rounded-full ${RISK_TOKENS[level].dotClass}`}
                aria-hidden="true"
              />
              {RISK_TOKENS[level].label}
            </span>
          ))}
        </div>
      </div>

      {/* Map + Compact Location Info Panel */}
      {filteredLocations.length === 0 ? (
        <EmptyState
          title="No locations match this filter"
          description="Switch back to All to view every monitored Pune location."
          actionLabel="Show all locations"
          onAction={() => setFilter('all')}
        />
      ) : (
        <div className="relative">
          <PuneMap
            locations={filteredLocations}
            selectedLocationId={activePanelLocation?.id ?? null}
            onSelectLocation={(loc) => setSelectedLocation(loc)}
            fitToBounds={filteredLocations.length > 1}
            className="h-[440px] w-full sm:h-[540px] lg:h-[600px]"
          />

          {activePanelLocation && (
            <div
              className="animate-dropdown-enter mt-3 rounded-lg border border-slate-200 bg-white p-4 shadow-md lg:absolute lg:right-4 lg:top-4 lg:z-10 lg:mt-0 lg:w-88 dark:border-slate-700 dark:bg-slate-900"
              role="region"
              aria-label={`Details for ${activePanelLocation.name}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <RiskBadge level={activePanelLocation.predictedRisk} prefix="Predicted" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {activePanelLocation.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLocation(null)}
                  aria-label="Close location panel"
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {(activePanelLocation.predictedDepthCm !== null &&
                activePanelLocation.predictedDepthCm !== undefined) ||
              activePanelLocation.forecastPeriod ? (
                <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-400">
                  {activePanelLocation.predictedDepthCm !== null &&
                    activePanelLocation.predictedDepthCm !== undefined && (
                      <span>
                        Est. depth:{' '}
                        <strong className="font-mono text-slate-900 dark:text-slate-200">
                          {activePanelLocation.predictedDepthCm.toFixed(1)} cm
                        </strong>
                      </span>
                    )}
                  {activePanelLocation.forecastPeriod && (
                    <span>Window: {activePanelLocation.forecastPeriod}</span>
                  )}
                </div>
              ) : null}

              <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                {activePanelLocation.roadCondition}
              </p>

              <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                {activePanelLocation.recommendedAction}
              </p>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  Updated {formatRelativeOrClockTime(activePanelLocation.lastUpdated)}
                </span>
                <Link
                  to={`/locations/${activePanelLocation.id}`}
                  className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
                >
                  Full details
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
