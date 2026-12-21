import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Bell,
  CloudRain,
  Droplets,
  FlaskConical,
  Home,
  Map as MapIcon,
  MapPin,
  Menu,
  Moon,
  Navigation,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAppPreferences } from '../context/AppPreferencesContext';
import { jalpathService } from '../services/jalpathService';
import type { WaterloggingAlert } from '../types/jalpath';
import { formatRelativeOrClockTime } from '../utils/risk';
import { RiskBadge } from './RiskBadge';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/map', label: 'Risk Map', icon: MapIcon },
  { to: '/route', label: 'Plan Route', icon: Navigation },
  { to: '/forecast', label: 'Rain Forecast', icon: CloudRain },
  { to: '/alerts', label: 'Alerts', icon: AlertTriangle },
  { to: '/demo', label: 'Demo Mode', icon: FlaskConical },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Layout({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentAlerts, setRecentAlerts] = useState<WaterloggingAlert[]>([]);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const location = useLocation();
  const { resolvedTheme, toggleTheme, preferredArea, operationMode } = useAppPreferences();

  useEffect(() => {
    let cancelled = false;
    jalpathService
      .getAlerts('all')
      .then((res) => {
        if (!cancelled) {
          setRecentAlerts(res.data.slice(0, 3));
        }
      })
      .catch(() => {
        // Keep notification drawer resilient if fetch fails
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Close drawer & popover on navigation
  useEffect(() => {
    setDrawerOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  // Escape key closes drawer or notification popover
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (drawerOpen) {
          setDrawerOpen(false);
          menuButtonRef.current?.focus();
        }
        if (notifOpen) {
          setNotifOpen(false);
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen, notifOpen]);

  // Prevent background scroll when drawer is open
  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = 'hidden';
      closeButtonRef.current?.focus();
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  // Close notification popover on outside click
  useEffect(() => {
    if (!notifOpen) return;
    function handleClick(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [notifOpen]);

  const urgentCount = recentAlerts.filter((a) => a.riskLevel === 'high').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="jalpath-nav-drawer"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-700 text-white">
                <Droplets className="h-4 w-4" />
              </span>
              <div>
                <span className="block text-base font-bold leading-none tracking-tight text-slate-900 dark:text-white">
                  JalPath
                </span>
                <span className="hidden text-[11px] leading-tight text-slate-500 sm:block dark:text-slate-400">
                  Know the road before you go.
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-1.5 text-xs font-medium text-slate-600 sm:flex dark:text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              <span>{preferredArea}, Pune</span>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Toggle recent waterlogging notifications"
                aria-expanded={notifOpen}
                className="relative flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Bell className="h-4 w-4" />
                {urgentCount > 0 && (
                  <span
                    className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-600 dark:bg-red-400"
                    aria-hidden="true"
                  />
                )}
              </button>

              {notifOpen && (
                <div className="animate-dropdown-enter absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Recent Warnings
                    </span>
                    <Link
                      to="/alerts"
                      className="text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="mt-2 space-y-2">
                    {recentAlerts.length === 0 ? (
                      <p className="py-2 text-xs text-slate-500 dark:text-slate-400">
                        No active alerts.
                      </p>
                    ) : (
                      recentAlerts.map((alert) => (
                        <Link
                          key={alert.id}
                          to={`/locations/${alert.locationId}`}
                          className="block rounded-md border border-slate-100 p-2.5 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/70"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <RiskBadge level={alert.riskLevel} />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {formatRelativeOrClockTime(alert.issuedAt)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {alert.locationName}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                            {alert.description}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {operationMode === 'demo' && (
        <div
          role="status"
          className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-xs font-bold tracking-wide text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
        >
          DEMONSTRATION DATA — NOT LIVE CONDITIONS
        </div>
      )}

      {/* Slide-out Navigation Overlay */}
      <div
        className={`fixed inset-0 z-40 bg-slate-950/50 transition-opacity duration-200 ${
          drawerOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden={!drawerOpen}
      />

      {/* Slide-out Navigation Drawer */}
      <aside
        id="jalpath-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        aria-hidden={!drawerOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 ease-out dark:border-slate-800 dark:bg-slate-900 ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <Link
            to="/"
            onClick={() => setDrawerOpen(false)}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-700 text-white">
              <Droplets className="h-4 w-4" />
            </span>
            <div>
              <span className="block text-base font-bold leading-none text-slate-900 dark:text-white">
                JalPath
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Pune Commuter Guide
              </span>
            </div>
          </Link>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              menuButtonRef.current?.focus();
            }}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                tabIndex={drawerOpen ? 0 : -1}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <p className="font-medium text-slate-700 dark:text-slate-300">Pune Monitored Network</p>
          <p className="mt-0.5">5 key spots · Early-warning predictions</p>
        </div>
      </aside>

      {/* Main Content */}
      <main
        key={location.pathname}
        className="animate-page-enter mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 md:py-7"
      >
        {children}
      </main>
    </div>
  );
}
