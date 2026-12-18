import type { MonitoredLocation, RiskLevel } from '../types/jalpath';

export interface RiskVisualTokens {
  label: string;
  shortLabel: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  dotClass: string;
  markerHex: string;
  markerBorderHex: string;
}

export const RISK_TOKENS: Record<RiskLevel, RiskVisualTokens> = {
  low: {
    label: 'Low risk',
    shortLabel: 'Low',
    textClass: 'text-emerald-800 dark:text-emerald-300',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/60',
    borderClass: 'border-emerald-200 dark:border-emerald-800/80',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    markerHex: '#16a34a',
    markerBorderHex: '#14532d',
  },
  medium: {
    label: 'Medium risk',
    shortLabel: 'Medium',
    textClass: 'text-amber-800 dark:text-amber-300',
    bgClass: 'bg-amber-50 dark:bg-amber-950/60',
    borderClass: 'border-amber-200 dark:border-amber-800/80',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    markerHex: '#d97706',
    markerBorderHex: '#78350f',
  },
  high: {
    label: 'High risk',
    shortLabel: 'High',
    textClass: 'text-red-800 dark:text-red-300',
    bgClass: 'bg-red-50 dark:bg-red-950/60',
    borderClass: 'border-red-200 dark:border-red-800/80',
    dotClass: 'bg-red-600 dark:bg-red-400',
    markerHex: '#dc2626',
    markerBorderHex: '#7f1d1d',
  },
};

export const UNAVAILABLE_RISK_TOKENS: RiskVisualTokens = {
  label: 'Unavailable',
  shortLabel: 'Unavailable',
  textClass: 'text-slate-700 dark:text-slate-300',
  bgClass: 'bg-slate-100 dark:bg-slate-800',
  borderClass: 'border-slate-300 dark:border-slate-700',
  dotClass: 'bg-slate-500 dark:bg-slate-400',
  markerHex: '#64748b',
  markerBorderHex: '#334155',
};

export function getRiskTokens(level: RiskLevel | null | undefined): RiskVisualTokens {
  if (!level) return UNAVAILABLE_RISK_TOKENS;
  return RISK_TOKENS[level];
}

export interface OverallRoadStatus {
  headline: string;
  detail: string;
  level: RiskLevel | null;
}

export function deriveOverallRoadStatus(locations: MonitoredLocation[]): OverallRoadStatus {
  if (locations.length === 0) {
    return {
      headline: 'No monitored road data',
      detail: 'Monitored Pune road predictions are currently unavailable.',
      level: null,
    };
  }

  const available = locations.filter((loc) => loc.predictedRisk !== null);
  if (available.length === 0) {
    return {
      headline: 'Predictions temporarily unavailable',
      detail: `Weather or measurement data is missing for the ${locations.length} monitored Pune locations.`,
      level: null,
    };
  }

  const highCount = available.filter((loc) => loc.predictedRisk === 'high').length;
  const mediumCount = available.filter((loc) => loc.predictedRisk === 'medium').length;

  if (highCount > 0) {
    return {
      headline: 'High-risk roads reported',
      detail: `${highCount} of ${locations.length} monitored Pune locations show high predicted waterlogging risk.`,
      level: 'high',
    };
  }

  if (mediumCount > 0) {
    return {
      headline: 'Some roads require caution',
      detail: `${mediumCount} of ${locations.length} monitored Pune locations show medium predicted waterlogging risk.`,
      level: 'medium',
    };
  }

  return {
    headline: 'Roads mostly clear',
    detail: `All ${available.length} evaluated Pune locations currently show low predicted waterlogging risk.`,
    level: 'low',
  };
}

export function formatRelativeOrClockTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}
