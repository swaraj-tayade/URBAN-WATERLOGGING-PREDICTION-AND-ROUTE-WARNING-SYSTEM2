import { useCallback, useState } from 'react';
import { AlertTriangle, CloudRain, Clock, Navigation } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataSourceNote } from '../components/DataSourceNote';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { jalpathService } from '../services/jalpathService';
import { formatRelativeOrClockTime } from '../utils/risk';

export function RainForecastPage() {
  const [selectedHourIndex, setSelectedHourIndex] = useState<number>(0);

  const {
    data: forecast,
    source,
    isLoading,
    error,
    reload,
  } = useAsyncResource(useCallback(() => jalpathService.getWeatherForecast(), []));

  if (isLoading) {
    return <LoadingState label="Loading Pune rainfall forecast..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  if (!forecast) {
    return (
      <EmptyState
        title="Rainfall forecast unavailable"
        description="Hourly forecast data could not be loaded right now."
        actionLabel="Reload"
        onAction={reload}
      />
    );
  }

  const maxMm = Math.max(25, ...forecast.hourly.map((h) => h.rainfallMmHr));
  const activeHour = forecast.hourly[selectedHourIndex] ?? forecast.hourly[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Pune Rain Forecast
            </h1>
            <DataSourceNote source={source} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {forecast.areaLabel} · Updated {formatRelativeOrClockTime(forecast.lastUpdated)}
          </p>
        </div>

        <Link
          to="/map"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          View Risk Map
        </Link>
      </div>

      {/* Warning Banner when rainfall raises waterlogging risk */}
      {forecast.increasesWaterloggingRisk && (
        <div
          className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-semibold">
                Forecast rainfall may increase waterlogging risk
              </p>
              <p className="mt-0.5 text-sm text-amber-900">{forecast.commuterAdvisory}</p>
            </div>
          </div>
          <Link
            to="/route"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Navigation className="h-3.5 w-3.5" />
            Plan Safer Route
          </Link>
        </div>
      )}

      {/* Current Conditions & Expected Totals */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Current Weather
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{forecast.temperatureC}°C</p>
          <p className="mt-0.5 text-sm text-slate-600">{forecast.currentCondition}</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Current Intensity
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900">
            {forecast.currentRainfallMmHr} mm/hr
          </p>
          <p className="mt-0.5 text-sm text-slate-600">{forecast.currentIntensity} rainfall</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Next 3 Hours Total
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-teal-800">
            {forecast.nextThreeHoursTotalMm} mm
          </p>
          <p className="mt-0.5 text-sm text-slate-600">Peak spell expected shortly</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Next 6 Hours Total
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900">
            {forecast.nextSixHoursTotalMm} mm
          </p>
          <p className="mt-0.5 text-sm text-slate-600">Gradual easing overnight</p>
        </div>
      </section>

      {/* Clean Interactive Hourly Rainfall Chart */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CloudRain className="h-4 w-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Hourly Rainfall Forecast (mm/hr)
            </h2>
          </div>
          {activeHour && (
            <div className="text-xs text-slate-600">
              Selected:{' '}
              <span className="font-mono font-semibold text-slate-900">{activeHour.timeLabel}</span>{' '}
              — {activeHour.rainfallMmHr} mm/hr ({activeHour.intensity} · {activeHour.condition})
            </div>
          )}
        </div>

        <div className="mt-5 overflow-x-auto pb-2">
          <div className="min-w-[540px]">
            <div className="flex h-52 items-end gap-2 border-b border-slate-200 pb-2 pt-6">
              {forecast.hourly.map((hour, index) => {
                const heightPct = Math.max(4, Math.round((hour.rainfallMmHr / maxMm) * 100));
                const isSelected = index === selectedHourIndex;
                const isHeavy = hour.intensity === 'Heavy';

                return (
                  <button
                    key={hour.timeLabel}
                    type="button"
                    onClick={() => setSelectedHourIndex(index)}
                    className="group flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                    aria-label={`${hour.timeLabel}: ${hour.rainfallMmHr} mm per hour, ${hour.intensity}`}
                  >
                    <span className="mb-1.5 font-mono text-[11px] font-medium text-slate-700">
                      {hour.rainfallMmHr}
                    </span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-10 rounded-t transition-colors ${
                        isSelected
                          ? 'bg-teal-700'
                          : isHeavy
                            ? 'bg-teal-600 group-hover:bg-teal-700'
                            : 'bg-teal-600/45 group-hover:bg-teal-600/75'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              {forecast.hourly.map((hour, index) => (
                <div
                  key={hour.timeLabel}
                  className={`flex-1 text-center font-mono text-xs ${
                    index === selectedHourIndex ? 'font-semibold text-teal-800' : 'text-slate-500'
                  }`}
                >
                  {hour.timeLabel}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Hourly Breakdown Table */}
        <div className="mt-6 overflow-x-auto border-t border-slate-100 pt-4">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-4 font-semibold">Time</th>
                <th className="py-2 pr-4 font-semibold">Rainfall</th>
                <th className="py-2 pr-4 font-semibold">Intensity</th>
                <th className="py-2 font-semibold">Expected Condition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {forecast.hourly.map((hour) => (
                <tr key={hour.timeLabel} className="text-slate-700">
                  <td className="py-2.5 pr-4 font-mono text-xs font-medium text-slate-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {hour.timeLabel}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-medium text-slate-900">
                    {hour.rainfallMmHr} mm/hr
                  </td>
                  <td className="py-2.5 pr-4">{hour.intensity}</td>
                  <td className="py-2.5 text-slate-600">{hour.condition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
