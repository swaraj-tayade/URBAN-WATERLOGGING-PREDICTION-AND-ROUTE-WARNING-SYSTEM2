import { ArrowRight, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { WaterloggingAlert } from '../types/jalpath';
import { formatRelativeOrClockTime } from '../utils/risk';
import { RiskBadge } from './RiskBadge';

interface AlertCardProps {
  alert: WaterloggingAlert;
}

export function AlertCard({ alert }: AlertCardProps) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge level={alert.riskLevel} />
          <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600">
            {alert.source === 'sample' ? 'Sample alert' : 'Live alert'}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <Clock className="h-3.5 w-3.5" />
          {formatRelativeOrClockTime(alert.issuedAt)}
        </span>
      </div>

      <h3 className="mt-3 text-base font-semibold text-slate-900">{alert.locationName}</h3>
      <p className="mt-1 text-sm text-slate-700">{alert.description}</p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <p className="text-sm text-slate-700">
          <span className="font-medium text-slate-900">Recommended action: </span>
          {alert.recommendedAction}
        </p>
        <Link
          to={`/locations/${alert.locationId}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-800"
        >
          Location details
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
