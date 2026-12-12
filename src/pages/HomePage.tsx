import { useCallback } from 'react';
import { ArrowRight, CloudRain, Navigation } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataSourceNote } from '../components/DataSourceNote';
import { LocationCard } from '../components/LocationCard';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { jalpathService } from '../services/jalpathService';
import { deriveOverallRoadStatus, formatRelativeOrClockTime, RISK_TOKENS } from '../utils/risk';

export function HomePage() {
  const weatherState = useAsyncResource(
    useCallback(() => jalpathService.getWeatherForecast(), []),
  );
  const locationsState = useAsyncResource(
    useCallback(() => jalpathService.getMonitoredLocations('all'), []),
  );

  const isLoading = weatherState.isLoading || locationsState.isLoading;
  const error = weatherState.error || locationsState.error;

  const handleRetry = () => {
    weatherState.reload();
    locationsState.reload();
  };

  if (isLoading) {
    return <LoadingState label="Loading Pune weather and monitored road conditions..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={handleRetry} />;
  }

  const weather = weatherState.data;
  const locations = locationsState.data ?? [];
  const overallStatus = deriveOverallRoadStatus(locations);
  const statusToken = RISK_TOKENS[overallStatus.level];
  const nextHours = weather?.hourly.slice(0, 4) ?? [];

  return (
    <div className="space-y-6">
      {/* Page Title & Primary Action */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${statusToken.bgClass} ${statusToken.textClass} ${statusToken.borderClass}`}
              >
                <span className={`h-2 w-2 rounded-full ${statusToken.dotClass}`} />
                {overallStatus.headline}
              </span>
              <DataSourceNote source={locationsState.source} />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Pune Commuter Road Briefing
            </h1>
            <p className="text-sm text-slate-600">
              {overallStatus.detail} Only monitored junctions are covered — check road conditions
              before starting your trip.
            </p>
          </div>

          <Link
            to="/route"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
          >
            <Navigation className="h-4 w-4" />
            Plan a Safer Route
          </Link>
        </div>
      </section>

      {/* Current Weather & Next Few Hours */}
      {weather && (
        <section
          aria-labelledby="current-weather-heading"
          className="rounded-lg border border-slate-200 bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CloudRain className="h-4 w-4 text-teal-700" />
              <h2 id="current-weather-heading" className="text-base font-semibold text-slate-900">
                Current Rainfall Situation — {weather.city}
              </h2>
            </div>
            <Link
              to="/forecast"
              className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-800"
            >
              Rain forecast
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Condition &amp; Temp
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {weather.temperatureC}°C · {weather.currentCondition}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Current Rainfall
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900">
                {weather.currentRainfallMmHr} mm/hr
              </p>
              <p className="text-xs text-slate-600">{weather.currentIntensity} intensity</p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Before You Travel
              </p>
              <p className="mt-1 text-sm text-slate-700">{weather.commuterAdvisory}</p>
            </div>
          </div>

          {/* Next few hours rain strip */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium text-slate-700">Next few hours</span>
              <span>Updated {formatRelativeOrClockTime(weather.lastUpdated)}</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {nextHours.map((slot) => (
                <div
                  key={slot.timeLabel}
                  className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <div>
                    <span className="block font-mono text-xs font-medium text-slate-900">
                      {slot.timeLabel}
                    </span>
                    <span className="block text-xs text-slate-500">{slot.intensity}</span>
                  </div>
                  <span className="font-mono text-sm font-semibold text-teal-800">
                    {slot.rainfallMmHr} mm/h
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Monitored Road Warnings */}
      <section aria-labelledby="monitored-roads-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="monitored-roads-heading" className="text-base font-semibold text-slate-900">
              Monitored Waterlogging Locations ({locations.length})
            </h2>
            <p className="text-xs text-slate-500">
              Predicted risk for selected Pune spots. Select a location for details.
            </p>
          </div>
          <Link
            to="/map"
            className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            Open Risk Map
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {locations.length === 0 ? (
          <EmptyState
            title="No monitored locations available"
            description="Location predictions could not be found."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {locations.map((loc) => (
              <LocationCard key={loc.id} location={loc} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
