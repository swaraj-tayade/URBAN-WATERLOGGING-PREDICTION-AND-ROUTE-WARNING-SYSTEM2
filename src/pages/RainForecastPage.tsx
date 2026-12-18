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

  const rainValues = forecast.hourly.map((h) => h.rainfallMmHr ?? 0);
  const maxMm = Math.max(20, ...rainValues);
  const activeHour = forecast.hourly[selectedHourIndex] ?? forecast.hourly[0];
  const isRiskPeriod = (rainfallMmHr: number | null) =>
    rainfallMmHr !== null && rainfallMmHr >= 8;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Rain Forecast
            </h1>
            <DataSourceNote source={source} />
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {forecast.areaLabel} · Updated {formatRelativeOrClockTime(forecast.lastUpdated)}
          </p>
        </div>

        <Link
          to="/map"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          View Risk Map
        </Link>
      </div>

      {/* Warning Banner */}
      {forecast.increasesWaterloggingRisk && (
        <div
          className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/80 dark:bg-amber-950/50 dark:text-amber-100"
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <p className="text-sm font-semibold">
                Forecast rainfall may raise waterlogging risk
              </p>
              <p className="mt-0.5 text-sm text-amber-900 dark:text-amber-200">
                {forecast.commuterAdvisory}
              </p>
            </div>
          </div>
          <Link
            to="/route"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800"
          >
            <Navigation className="h-3.5 w-3.5" />
            Plan Route
          </Link>
        </div>
      )}

      {/* Current Conditions */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Current Weather
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {forecast.temperatureC !== null ? `${forecast.temperatureC}°C` : 'N/A'}
          </p>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {forecast.currentCondition}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Current Rainfall
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
            {forecast.currentRainfallMmHr !== null
              ? `${forecast.currentRainfallMmHr} mm/hr`
              : 'Unavailable'}
          </p>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {forecast.currentIntensity} intensity
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Next 3 Hours
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-teal-700 dark:text-teal-400">
            {forecast.nextThreeHoursTotalMm !== null
              ? `${forecast.nextThreeHoursTotalMm} mm`
              : 'Unavailable'}
          </p>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Expected rainfall total
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Next 6 Hours
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
            {forecast.nextSixHoursTotalMm !== null
              ? `${forecast.nextSixHoursTotalMm} mm`
              : 'Unavailable'}
          </p>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Expected rainfall total
          </p>
        </div>
      </section>

      {/* Hourly Rainfall Chart */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CloudRain className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Hourly Rainfall Forecast (mm/hr)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
              Higher waterlogging risk period
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-teal-600" />
              Light / dry period
            </span>
          </div>
        </div>

        {activeHour && (
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            Selected:{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              {activeHour.timeLabel}
            </span>{' '}
            —{' '}
            {activeHour.rainfallMmHr !== null ? `${activeHour.rainfallMmHr} mm/hr` : 'N/A'} (
            {activeHour.intensity} · {activeHour.condition}
            {activeHour.precipitationProbability !== null &&
            activeHour.precipitationProbability !== undefined
              ? ` · ${activeHour.precipitationProbability}% probability`
              : ''}
            )
          </p>
        )}

        <div className="mt-4 overflow-x-auto pb-2">
          <div className="min-w-[540px]">
            <div className="flex h-52 items-end gap-2 border-b border-slate-200 pb-2 pt-6 dark:border-slate-800">
              {forecast.hourly.map((hour, index) => {
                const rainVal = hour.rainfallMmHr ?? 0;
                const heightPct = Math.max(4, Math.round((rainVal / maxMm) * 100));
                const isSelected = index === selectedHourIndex;
                const highRiskPeriod = isRiskPeriod(hour.rainfallMmHr);

                const barColor = highRiskPeriod
                  ? isSelected
                    ? 'bg-amber-600 dark:bg-amber-500'
                    : 'bg-amber-500/80 group-hover:bg-amber-600 dark:bg-amber-500/70'
                  : isSelected
                    ? 'bg-teal-700 dark:bg-teal-500'
                    : 'bg-teal-600/50 group-hover:bg-teal-700/80 dark:bg-teal-500/45 dark:group-hover:bg-teal-500/75';

                return (
                  <button
                    key={hour.timeLabel}
                    type="button"
                    onClick={() => setSelectedHourIndex(index)}
                    className="group flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                    aria-label={`${hour.timeLabel}: ${rainVal} mm per hour, ${hour.intensity}`}
                  >
                    <span className="mb-1.5 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-300">
                      {hour.rainfallMmHr !== null ? hour.rainfallMmHr : '—'}
                    </span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-10 rounded-t transition-colors ${barColor}`}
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
                    index === selectedHourIndex
                      ? 'font-semibold text-teal-700 dark:text-teal-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {hour.timeLabel}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Hourly Table */}
        <div className="mt-6 overflow-x-auto border-t border-slate-100 pt-4 dark:border-slate-800">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 pr-4 font-semibold">Time</th>
                <th className="py-2 pr-4 font-semibold">Rainfall</th>
                <th className="py-2 pr-4 font-semibold">Chance</th>
                <th className="py-2 pr-4 font-semibold">Intensity</th>
                <th className="py-2 font-semibold">Road Risk Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {forecast.hourly.map((hour) => {
                const elevated = isRiskPeriod(hour.rainfallMmHr);
                return (
                  <tr key={hour.timeLabel} className="text-slate-700 dark:text-slate-300">
                    <td className="py-2.5 pr-4 font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                        {hour.timeLabel}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono font-medium text-slate-900 dark:text-slate-100">
                      {hour.rainfallMmHr !== null ? `${hour.rainfallMmHr} mm/hr` : 'N/A'}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs">
                      {hour.precipitationProbability !== null &&
                      hour.precipitationProbability !== undefined
                        ? `${hour.precipitationProbability}%`
                        : '—'}
                    </td>
                    <td className="py-2.5 pr-4">{hour.intensity}</td>
                    <td className="py-2.5">
                      {elevated ? (
                        <span className="font-medium text-amber-800 dark:text-amber-300">
                          Elevated waterlogging risk
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">Normal wet road</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {forecast.attribution && (
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            {forecast.attribution}
          </p>
        )}
      </section>
    </div>
  );
}
