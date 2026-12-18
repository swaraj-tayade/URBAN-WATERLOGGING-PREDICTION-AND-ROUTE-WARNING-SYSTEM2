import type { RiskLevel } from '../types/jalpath';
import { getRiskTokens } from '../utils/risk';

interface RiskBadgeProps {
  level: RiskLevel | null | undefined;
  prefix?: string;
  size?: 'sm' | 'md';
}

export function RiskBadge({ level, prefix, size = 'sm' }: RiskBadgeProps) {
  const token = getRiskTokens(level);
  const padding = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${padding} ${token.bgClass} ${token.textClass} ${token.borderClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${token.dotClass}`} aria-hidden="true" />
      <span>{prefix ? `${prefix}: ${token.shortLabel}` : token.label}</span>
    </span>
  );
}
