import { ArrowRight, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { AlertCategory, WaterloggingAlert } from '../types/jalpath';
import { formatRelativeOrClockTime } from '../utils/risk';
import { RiskBadge } from './RiskBadge';

interface AlertCardProps {
  alert: WaterloggingAlert;
}

const CATEGORY_LABELS: Record<AlertCategory, string> = {
  forecast_prediction: 'Forecast prediction',
  user_report: 'User report (unverified)',
  verified_observation: 'Verified observation',
};

export function AlertCard({ alert }: AlertCardProps) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 transition-colors sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge level={alert.riskLevel} />
          <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {CATEGORY_LABELS[alert.category]}
          </span>
          {alert.dataQuality === 'demonstration' && (
            <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
              Demonstration params
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          <Clock className="h-3.5 w-3.5" />
          {formatRelativeOrClockTime(alert.issuedAt)}
        </span>
      </div>

      <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
        {alert.locationName}
      </h3>
      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{alert.description}</p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
        <p className="text-sm text-slate-700 dark:text-slate-300">
          <span className="font-medium text-slate-900 dark:text-slate-100">
            Recommended action:{' '}
          </span>
          {alert.recommendedAction}
        </p>
        {alert.locationId !== 'custom-report' && (
          <Link
            to={`/locations/${alert.locationId}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
          >
            Location details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </article>
  );
}
