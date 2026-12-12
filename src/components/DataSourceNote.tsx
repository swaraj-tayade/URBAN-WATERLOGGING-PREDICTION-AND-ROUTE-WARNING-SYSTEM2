import type { DataSource } from '../types/jalpath';

interface DataSourceNoteProps {
  source: DataSource | null;
  className?: string;
}

export function DataSourceNote({ source, className = '' }: DataSourceNoteProps) {
  if (!source) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium ${
        source === 'live'
          ? 'border-teal-200 bg-teal-50 text-teal-800'
          : 'border-slate-200 bg-slate-100 text-slate-600'
      } ${className}`}
    >
      {source === 'live' ? 'Live prediction feed' : 'Sample demonstration data'}
    </span>
  );
}
