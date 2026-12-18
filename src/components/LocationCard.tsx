import { ChevronRight, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MonitoredLocation } from '../types/jalpath';
import { formatRelativeOrClockTime } from '../utils/risk';
import { RiskBadge } from './RiskBadge';

interface LocationCardProps {
  location: MonitoredLocation;
  compact?: boolean;
}

export function LocationCard({ location, compact = false }: LocationCardProps) {
  return (
    <Link
      to={`/locations/${location.id}`}
      className="group block rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-teal-600/60 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500/60 dark:hover:bg-slate-800/60"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900 group-hover:text-teal-800 dark:text-slate-100 dark:group-hover:text-teal-400">
            {location.name}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {location.roadSegment}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RiskBadge level={location.predictedRisk} prefix="Predicted" />
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:text-slate-500 dark:group-hover:text-teal-400" />
        </div>
      </div>

      <p className="mt-2.5 text-sm text-slate-700 dark:text-slate-300">{location.roadCondition}</p>

      {!compact && (
        <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
          Action:{' '}
          <span className="font-normal text-slate-700 dark:text-slate-300">
            {location.recommendedAction}
          </span>
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          Updated {formatRelativeOrClockTime(location.lastUpdated)}
        </span>
        <span>{location.source === 'sample' ? 'Sample prediction' : 'Live prediction'}</span>
      </div>
    </Link>
  );
}
