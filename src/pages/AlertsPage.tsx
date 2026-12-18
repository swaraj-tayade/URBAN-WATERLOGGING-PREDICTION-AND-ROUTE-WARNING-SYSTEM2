import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { Navigation, PlusCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AlertCard } from '../components/AlertCard';
import { DataSourceNote } from '../components/DataSourceNote';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { hasConfiguredLiveBackend } from '../services/apiClient';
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
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportLocationName, setReportLocationName] = useState('');
  const [reportSeverity, setReportSeverity] = useState<RiskLevel>('medium');
  const [reportDescription, setReportDescription] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportStatus, setReportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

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

  const handleReportSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setReportStatus(null);

    if (reportLocationName.trim().length < 2 || reportDescription.trim().length < 5) {
      setReportStatus({
        type: 'error',
        message: 'Enter a location name and a short description of what you observed.',
      });
      return;
    }

    setSubmittingReport(true);
    try {
      await jalpathService.submitReport({
        locationName: reportLocationName.trim(),
        observedSeverity: reportSeverity,
        description: reportDescription.trim(),
      });
      setReportLocationName('');
      setReportDescription('');
      setShowReportForm(false);
      setReportStatus({
        type: 'success',
        message: 'Report submitted as an unverified user observation.',
      });
      reload();
    } catch (err: unknown) {
      setReportStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to submit waterlogging report.',
      });
    } finally {
      setSubmittingReport(false);
    }
  };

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
            Forecast-based predictions are separated from unverified commuter reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasConfiguredLiveBackend() && (
            <button
              type="button"
              onClick={() => setShowReportForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <PlusCircle className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              Report Waterlogging
            </button>
          )}

          <Link
            to="/route"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
          >
            <Navigation className="h-4 w-4" />
            Plan Route
          </Link>
        </div>
      </div>

      {reportStatus && (
        <div
          role="status"
          className={`rounded-md border px-4 py-3 text-sm ${
            reportStatus.type === 'success'
              ? 'border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200'
              : 'border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200'
          }`}
        >
          {reportStatus.message}
        </div>
      )}

      {showReportForm && (
        <form
          onSubmit={handleReportSubmit}
          className="animate-dropdown-enter space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Submit a Commuter Waterlogging Report
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Submitted reports are clearly marked as unverified until confirmed.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="report-location"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                Road / Junction
              </label>
              <input
                id="report-location"
                type="text"
                value={reportLocationName}
                onChange={(e) => setReportLocationName(e.target.value)}
                placeholder="e.g. Near Dandekar Bridge"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="report-severity"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                Observed Severity
              </label>
              <select
                id="report-severity"
                value={reportSeverity}
                onChange={(e) => setReportSeverity(e.target.value as RiskLevel)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="low">Low (minor puddles)</option>
                <option value="medium">Medium (slow traffic)</option>
                <option value="high">High (deep water / hard to pass)</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="report-desc"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
            >
              Description
            </label>
            <textarea
              id="report-desc"
              rows={2}
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              placeholder="Briefly describe the waterlogging condition..."
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowReportForm(false)}
              className="rounded-md border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingReport}
              className="rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {submittingReport ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      )}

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
