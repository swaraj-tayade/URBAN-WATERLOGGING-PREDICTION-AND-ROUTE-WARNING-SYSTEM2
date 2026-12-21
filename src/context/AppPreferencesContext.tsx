import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type OperationMode = 'live' | 'demo';

const THEME_STORAGE_KEY = 'jalpath-theme-mode';
const AREA_STORAGE_KEY = 'jalpath-preferred-area';
const MODE_STORAGE_KEY = 'jalpath-operation-mode';
const DEMO_SETTINGS_STORAGE_KEY = 'jalpath-demo-settings';

export interface DemoSettings {
  scenarioId: string;
  locationId: string;
  rainfallIntensityMmHr: number;
  durationMinutes: number;
  drainageScale: number;
  terrainSlopeDeg: number;
  elevationM: number | null;
  catchmentScale: number;
  lowPointScale: number;
}

interface AppPreferencesContextValue {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  preferredArea: string;
  setPreferredArea: (area: string) => void;
  operationMode: OperationMode;
  setOperationMode: (mode: OperationMode) => void;
  demoSettings: DemoSettings;
  setDemoSettings: (settings: DemoSettings) => void;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

function readInitialThemeMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
  } catch {
    // Ignore storage read failures
  }
  return 'system';
}

function readInitialArea(): string {
  try {
    return localStorage.getItem(AREA_STORAGE_KEY) || 'Pune Central';
  } catch {
    return 'Pune Central';
  }
}

function readInitialOperationMode(): OperationMode {
  try {
    return localStorage.getItem(MODE_STORAGE_KEY) === 'demo' ? 'demo' : 'live';
  } catch {
    return 'live';
  }
}

function readInitialDemoSettings(): DemoSettings {
  const fallback: DemoSettings = {
    scenarioId: 'normal',
    locationId: '',
    rainfallIntensityMmHr: 5,
    durationMinutes: 30,
    drainageScale: 1.25,
    terrainSlopeDeg: 1,
    elevationM: null,
    catchmentScale: 1,
    lowPointScale: 1,
  };
  try {
    const raw = localStorage.getItem(DEMO_SETTINGS_STORAGE_KEY);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function AppPreferencesProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readInitialThemeMode);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );
  const [preferredArea, setPreferredAreaState] = useState<string>(readInitialArea);
  const [operationMode, setOperationModeState] =
    useState<OperationMode>(readInitialOperationMode);
  const [demoSettings, setDemoSettingsState] =
    useState<DemoSettings>(readInitialDemoSettings);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  const resolvedTheme: ResolvedTheme =
    themeMode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage write failures
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setThemeMode]);

  const setPreferredArea = useCallback((area: string) => {
    setPreferredAreaState(area);
    try {
      localStorage.setItem(AREA_STORAGE_KEY, area);
    } catch {
      // Ignore storage write failures
    }
  }, []);

  const setOperationMode = useCallback((mode: OperationMode) => {
    setOperationModeState(mode);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage write failures
    }
  }, []);

  const setDemoSettings = useCallback((settings: DemoSettings) => {
    setDemoSettingsState(settings);
    try {
      localStorage.setItem(DEMO_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage write failures
    }
  }, []);

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      themeMode,
      resolvedTheme,
      setThemeMode,
      toggleTheme,
      preferredArea,
      setPreferredArea,
      operationMode,
      setOperationMode,
      demoSettings,
      setDemoSettings,
    }),
    [
      themeMode,
      resolvedTheme,
      setThemeMode,
      toggleTheme,
      preferredArea,
      setPreferredArea,
      operationMode,
      setOperationMode,
      demoSettings,
      setDemoSettings,
    ],
  );

  return <AppPreferencesContext.Provider value={value}>{children}</AppPreferencesContext.Provider>;
}

export function useAppPreferences(): AppPreferencesContextValue {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    throw new Error('useAppPreferences must be used within AppPreferencesProvider');
  }
  return ctx;
}
