import { useCallback } from 'react';
import { ArrowRight, Cloud, CloudDrizzle, CloudRain, Clock, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataSourceNote } from '../components/DataSourceNote';
import { RiskBadge } from '../components/RiskBadge';
import { RouteFinder } from '../components/RouteFinder';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { jalpathService } from '../services/jalpathService';
import {
  deriveOverallRoadStatus,
  formatRelativeOrClockTime,
  getRiskTokens,
} from '../utils/risk';

function WeatherConditionIcon({ intensity }: { intensity: string }) {
  if (intensity === 'Heavy' || intensity === 'Moderate') {
    return <CloudRain className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />;
  }
  if (intensity === 'Light') {
    return (
      <CloudDrizzle className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
    );
  }
  if (intensity === 'None') {
    return <Cloud className="h-5 w-5 text-slate-600 dark:text-slate-300" aria-hidden="true" />;
  }
  return <Sun className="h-5 w-5 text-amber-500" aria-hidden="true" />;
}

export function HomePage() {
  const weatherState = useAsyncResource(
    useCallback(() => jalpathService.getWeatherForecast(), []),
  );
  const locationsState = useAsyncResource(
    useCallback(() => jalpathService.getMonitoredLocations('all'), []),
  );
  const alertsState = useAsyncResource(
    useCallback(() => jalpathService.getAlerts('all'), []),
  );

  const isLoading =
    weatherState.isLoading || locationsState.isLoading || alertsState.isLoading;
  const error = weatherState.error || locationsState.error || alertsState.error;

  const handleRetry = () => {
    weatherState.reload();
    locationsState.reload();
    alertsState.reload();
  };

  if (isLoading) {
    return <LoadingState label="Loading Pune weather and road conditions..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={handleRetry} />;
  }

  const weather = weatherState.data;
  const locations = locationsState.data ?? [];
  const alerts = alertsState.data ?? [];
  const overallStatus = deriveOverallRoadStatus(locations);
  const statusToken = getRiskTokens(overallStatus.level);
  const nextHours = weather?.hourly.slice(0, 4) ?? [];

  const priorityLocations = locations.filter(
    (loc) => loc.predictedRisk === 'high' || loc.predictedRisk === 'medium',
  );
  const displayedLocations =
    priorityLocations.length > 0 ? priorityLocations : locations.slice(0, 3);

  const sortedAlerts = [...alerts].sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 };
    return rank[a.riskLevel] - rank[b.riskLevel];
  });
  const topAlerts = sortedAlerts.slice(0, 3);

  return (
    <div className="space-y-5">
      {/* A. Compact Weather Section (First thing users see) */}
      {weather && (
        <section
          aria-labelledby="home-weather-heading"
          className="rounded-lg border border-slate-200 bg-white p-4 transition-colors sm:p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <WeatherConditionIcon intensity={weather.currentIntensity} />
              <div>
                <h1
                  id="home-weather-heading"
                  className="text-base font-bold text-slate-900 sm:text-lg dark:text-white"
                >
                  {weather.temperatureC !== null ? `${weather.temperatureC}°C · ` : ''}
                  {weather.currentCondition} in {weather.city}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Current rain:{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-200">
                    {weather.currentRainfallMmHr !== null
                      ? `${weather.currentRainfallMmHr} mm/hr`
                      : 'Unavailable'}
                  </span>{' '}
                  ({weather.currentIntensity})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Updated {formatRelativeOrClockTime(weather.lastUpdated)}
              </span>
              <Link
                to="/forecast"
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
              >
                Full forecast
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4 dark:border-slate-800">
            {nextHours.map((slot) => (
              <div
                key={slot.timeLabel}
                className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-800/70"
              >
                <div>
                  <span className="block font-mono font-medium text-slate-700 dark:text-slate-300">
                    {slot.timeLabel}
                  </span>
                  {slot.precipitationProbability !== null &&
                    slot.precipitationProbability !== undefined && (
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {slot.precipitationProbability}% chance
                      </span>
                    )}
                </div>
                <span className="font-mono font-semibold text-teal-800 dark:text-teal-300">
                  {slot.rainfallMmHr !== null ? `${slot.rainfallMmHr} mm/h` : 'N/A'}
                </span>
              </div>
            ))}
          </div>
          {weather.attribution && (
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              {weather.attribution}
            </p>
          )}
        </section>
      )}

      {/* B. Prominent Route Finder (Second main section) */}
      <RouteFinder compactHeader />

      {/* C. Compact Road Conditions Section */}
      <section
        aria-labelledby="home-road-conditions-heading"
        className="rounded-lg border border-slate-200 bg-white p-4 transition-colors sm:p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="home-road-conditions-heading"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              Road Conditions
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusToken.bgClass} ${statusToken.textClass} ${statusToken.borderClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusToken.dotClass}`} />
              {overallStatus.headline}
            </span>
            <DataSourceNote source={locationsState.source} />
          </div>

          <Link
            to="/map"
            className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
          >
            View Risk Map
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{overallStatus.detail}</p>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {/* Monitored Locations Status */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {priorityLocations.length > 0
                ? 'Elevated Risk Locations'
                : 'Monitored Locations'}
            </h3>
            {displayedLocations.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No monitored locations available.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {displayedLocations.map((loc) => (
                  <li key={loc.id}>
                    <Link
                      to={`/locations/${loc.id}`}
                      className="flex items-start justify-between gap-3 p-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {loc.name}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-600 dark:text-slate-400">
                          {loc.roadCondition}
                        </p>
                      </div>
                      <RiskBadge level={loc.predictedRisk} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Important Waterlogging Alerts */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Important Alerts
              </h3>
              <Link
                to="/alerts"
                className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                All alerts
              </Link>
            </div>
            {topAlerts.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-400">No active alerts.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {topAlerts.map((alert) => (
                  <li key={alert.id}>
                    <Link
                      to={
                        alert.locationId !== 'custom-report'
                          ? `/locations/${alert.locationId}`
                          : '/alerts'
                      }
                      className="flex items-start justify-between gap-3 p-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {alert.locationName}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-600 dark:text-slate-400">
                          {alert.description}
                        </p>
                      </div>
                      <RiskBadge level={alert.riskLevel} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
