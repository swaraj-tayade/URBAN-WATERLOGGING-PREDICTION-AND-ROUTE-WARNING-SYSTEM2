import { useCallback } from 'react';
import { ArrowLeft, Clock, CloudRain, Navigation } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DataSourceNote } from '../components/DataSourceNote';
import { PuneMap } from '../components/PuneMap';
import { RiskBadge } from '../components/RiskBadge';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { jalpathService } from '../services/jalpathService';
import { formatRelativeOrClockTime } from '../utils/risk';

export function LocationDetailsPage() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    data: location,
    source,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    useCallback(() => jalpathService.getLocationById(id), [id]),
    [id],
  );

  if (isLoading) {
    return <LoadingState label="Loading location details..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  if (!location) {
    return (
      <EmptyState
        title="Monitored location not found"
        description="This location is not part of the currently monitored Pune junctions."
        actionLabel="Return to Risk Map"
        onAction={() => navigate('/map')}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
      </div>

      {/* Header */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <RiskBadge level={location.predictedRisk} prefix="Predicted risk" size="md" />
              <DataSourceNote source={source} />
              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {location.dataQuality === 'verified'
                  ? 'Verified field data'
                  : location.dataQuality === 'estimated'
                    ? 'Estimated parameters'
                    : 'Testing parameters'}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              {location.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {location.area} · {location.roadSegment}
            </p>
            <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              Last updated {formatRelativeOrClockTime(location.lastUpdated)}
            </p>
          </div>

          <Link
            to="/route"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
          >
            <Navigation className="h-4 w-4" />
            Plan Route
          </Link>
        </div>
      </section>

      {/* Key Commuter Information + Small Location Map */}
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Expected Road Condition
            </h2>
            <p className="mt-2 text-base text-slate-900 dark:text-slate-100">
              {location.roadCondition}
            </p>

            {location.predictedDepthCm !== null && location.predictedDepthCm !== undefined && (
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Estimated potential depth:{' '}
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {location.predictedDepthCm.toFixed(1)} cm
                </span>
                {location.forecastPeriod ? ` (${location.forecastPeriod})` : ''}
              </p>
            )}

            <h2 className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Recommended Commuter Action
            </h2>
            <p className="mt-2 text-base font-medium text-slate-900 dark:text-slate-100">
              {location.recommendedAction}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <CloudRain className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Local Rainfall Forecast
              </h2>
            </div>
            <p className="mt-2 font-mono text-lg font-semibold text-slate-900 dark:text-white">
              {location.upcomingRainMmHr !== null
                ? `${location.upcomingRainMmHr.toFixed(1)} mm/hr expected`
                : 'Rainfall forecast unavailable'}
            </p>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
              {location.forecastSummary}
            </p>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Monitored Spot Location
            </p>
            <PuneMap
              locations={[location]}
              selectedLocationId={location.id}
              center={[location.coordinates.lat, location.coordinates.lng]}
              zoom={15}
              className="h-64 w-full sm:h-72"
              ariaLabel={`Map showing ${location.name}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
