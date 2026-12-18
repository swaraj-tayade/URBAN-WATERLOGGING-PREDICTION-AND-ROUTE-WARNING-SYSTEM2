import { useCallback, useMemo, useState } from 'react';
import { Navigation } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AlertCard } from '../components/AlertCard';
import { DataSourceNote } from '../components/DataSourceNote';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { jalpathService } from '../services/jalpathService';
import type { RiskLevel } from '../types/jalpath';

type AlertFilter = 'all' | RiskLevel;

const ALERT_FILTERS: { value: AlertFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const RISK_PRIORITY: Record<RiskLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function AlertsPage() {
  const [filter, setFilter] = useState<AlertFilter>('all');

  const {
    data: allAlerts,
    source,
    isLoading,
    error,
    reload,
  } = useAsyncResource(useCallback(() => jalpathService.getAlerts('all'), []));

  const sortedAlerts = useMemo(() => {
    if (!allAlerts) return [];
    return [...allAlerts].sort(
      (a, b) => RISK_PRIORITY[a.riskLevel] - RISK_PRIORITY[b.riskLevel],
    );
  }, [allAlerts]);

  const filteredAlerts = useMemo(() => {
    if (filter === 'all') return sortedAlerts;
    return sortedAlerts.filter((alert) => alert.riskLevel === filter);
  }, [sortedAlerts, filter]);

  const counts = useMemo(() => {
    const items = allAlerts ?? [];
    return {
      all: items.length,
      high: items.filter((a) => a.riskLevel === 'high').length,
      medium: items.filter((a) => a.riskLevel === 'medium').length,
      low: items.filter((a) => a.riskLevel === 'low').length,
    };
  }, [allAlerts]);

  if (isLoading) {
    return <LoadingState label="Loading waterlogging alerts..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Alerts
            </h1>
            <DataSourceNote source={source} />
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            High-risk road warnings appear first.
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

      {/* Filter Pills */}
      <div
        className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-3 transition-colors dark:border-slate-800 dark:bg-slate-900"
        role="group"
        aria-label="Filter alerts by risk level"
      >
        {ALERT_FILTERS.map((option) => {
          const active = filter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              aria-pressed={active}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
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

      {/* Alert List */}
      {filteredAlerts.length === 0 ? (
        <EmptyState
          title="No alerts match this filter"
          description="There are no alerts at this risk level right now."
          actionLabel="Show all alerts"
          onAction={() => setFilter('all')}
        />
      ) : (
        <div className="space-y-3">
          {filteredAlerts.map((alert) => (
            <AlertCard key={alert.id} alert={alert} />
          ))}
        </div>
      )}
    </div>
  );
}
