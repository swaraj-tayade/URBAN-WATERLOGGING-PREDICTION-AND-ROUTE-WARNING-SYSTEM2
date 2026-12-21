import { FlaskConical, Monitor, Moon, Sun } from 'lucide-react';
import { DataSourceNote } from '../components/DataSourceNote';
import { useAppPreferences, type ThemeMode } from '../context/AppPreferencesContext';
import { hasConfiguredLiveBackend } from '../services/apiClient';
import { PUNE_LANDMARKS } from '../services/mockData';

const THEME_OPTIONS: {
  value: ThemeMode;
  label: string;
  description: string;
  icon: typeof Sun;
}[] = [
  {
    value: 'light',
    label: 'Light Mode',
    description: 'Bright neutral surface for daytime commuting.',
    icon: Sun,
  },
  {
    value: 'dark',
    label: 'Dark Mode',
    description: 'Dark neutral background with reduced glare at night.',
    icon: Moon,
  },
  {
    value: 'system',
    label: 'System Default',
    description: 'Matches your device appearance automatically.',
    icon: Monitor,
  },
];

const AREA_OPTIONS = [
  'Pune Central',
  ...Array.from(new Set(PUNE_LANDMARKS.map((item) => item.area))),
];

export function SettingsPage() {
  const {
    themeMode,
    setThemeMode,
    preferredArea,
    setPreferredArea,
    operationMode,
    setOperationMode,
  } = useAppPreferences();
  const isLive = hasConfiguredLiveBackend();
  const isDemo = operationMode === 'demo';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Customize appearance and your default Pune area. Changes save automatically.
        </p>
      </div>

      {/* Theme Selection */}
      <section
        aria-labelledby="theme-settings-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900"
      >
        <h2
          id="theme-settings-heading"
          className="text-base font-semibold text-slate-900 dark:text-white"
        >
          Appearance
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Choose how JalPath looks across all pages.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Theme mode">
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = themeMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setThemeMode(option.value)}
                className={`flex flex-col items-start rounded-lg border p-4 text-left transition-colors ${
                  active
                    ? 'border-2 border-teal-700 bg-teal-50/40 dark:border-teal-500 dark:bg-teal-950/30'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    active
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <span className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                  {option.label}
                </span>
                <span className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {option.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Default Pune Location */}
      <section
        aria-labelledby="location-settings-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900"
      >
        <h2
          id="location-settings-heading"
          className="text-base font-semibold text-slate-900 dark:text-white"
        >
          Default Pune Area
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Displayed in the top bar for quick reference.
        </p>

        <div className="mt-4 max-w-sm">
          <label
            htmlFor="preferred-area-select"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
          >
            Preferred Area
          </label>
          <select
            id="preferred-area-select"
            value={preferredArea}
            onChange={(e) => setPreferredArea(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-teal-500 dark:focus:ring-teal-500"
          >
            {AREA_OPTIONS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Operation Mode */}
      <section
        aria-labelledby="operation-mode-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-amber-700 dark:text-amber-400" />
          <h2
            id="operation-mode-heading"
            className="text-base font-semibold text-slate-900 dark:text-white"
          >
            Operation Mode
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Switch between live services and synthetic presentation scenarios.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Operation mode">
          {([
            {
              value: 'live',
              label: 'Live Mode',
              description: 'Open-Meteo weather, live routing and monitored-location predictions.',
            },
            {
              value: 'demo',
              label: 'Demo Mode',
              description: 'Synthetic scenarios using the same waterlogging prediction engine.',
            },
          ] as const).map((option) => {
            const active = operationMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setOperationMode(option.value)}
                className={`rounded-lg border p-4 text-left ${
                  active
                    ? 'border-2 border-teal-700 bg-teal-50/40 dark:border-teal-500 dark:bg-teal-950/30'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                  {option.label}
                </span>
                <span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">
                  {option.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Service Status */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Data Source
          </h2>
          <DataSourceNote source={isLive ? 'live' : 'sample'} />
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {isDemo
            ? 'Demonstration Mode is active. Synthetic inputs are separate from live weather and observed reports.'
            : isLive
              ? 'Connected to the live JalPath road prediction and routing service.'
              : 'Using offline sample data until live services are connected.'}
        </p>
      </section>
    </div>
  );
}
