import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Bell,
  CloudRain,
  Droplets,
  Home,
  Map as MapIcon,
  MapPin,
  Navigation,
} from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { jalpathService } from '../services/jalpathService';
import type { WaterloggingAlert } from '../types/jalpath';
import { formatRelativeOrClockTime } from '../utils/risk';
import { RiskBadge } from './RiskBadge';

interface NavItem {
  to: string;
  label: string;
  mobileLabel: string;
  icon: typeof Home;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', mobileLabel: 'Home', icon: Home },
  { to: '/map', label: 'Risk Map', mobileLabel: 'Map', icon: MapIcon },
  { to: '/route', label: 'Plan Route', mobileLabel: 'Route', icon: Navigation },
  { to: '/forecast', label: 'Rain Forecast', mobileLabel: 'Rain', icon: CloudRain },
  { to: '/alerts', label: 'Alerts', mobileLabel: 'Alerts', icon: AlertTriangle },
];

export function Layout({ children }: { children: ReactNode }) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentAlerts, setRecentAlerts] = useState<WaterloggingAlert[]>([]);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();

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

  // Close popover on route change or outside click
  useEffect(() => {
    setNotifOpen(false);
  }, [location.pathname]);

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
    <div className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:flex md:w-60 md:flex-col md:border-r md:border-slate-200 md:bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-700 text-white">
              <Droplets className="h-4 w-4" />
            </span>
            <div>
              <span className="block text-base font-bold tracking-tight text-slate-900">
                JalPath
              </span>
              <span className="block text-[11px] leading-tight text-slate-500">
                Know the road before you go.
              </span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <p className="font-medium text-slate-700">Pune Monitored Network</p>
          <p className="mt-0.5">5 key spots · Early-warning predictions</p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen flex-1 flex-col md:pl-60">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-2.5 md:hidden">
            <Link to="/" className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-700 text-white">
                <Droplets className="h-4 w-4" />
              </span>
              <span className="text-base font-bold tracking-tight text-slate-900">JalPath</span>
            </Link>
          </div>

          <div className="hidden items-center gap-2 text-sm text-slate-600 md:flex">
            <MapPin className="h-4 w-4 text-teal-700" />
            <span className="font-medium text-slate-800">Pune, Maharashtra</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 text-xs font-medium text-slate-700 md:hidden">
              <MapPin className="h-3.5 w-3.5 text-teal-700" />
              <span>Pune, MH</span>
            </div>

            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Toggle recent waterlogging notifications"
                aria-expanded={notifOpen}
                className="relative flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {urgentCount > 0 && (
                  <span
                    className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-600"
                    aria-hidden="true"
                  />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Recent Warnings (Sample)
                    </span>
                    <Link
                      to="/alerts"
                      className="text-xs font-medium text-teal-700 hover:text-teal-800"
                    >
                      All alerts
                    </Link>
                  </div>
                  <div className="mt-2 space-y-2">
                    {recentAlerts.length === 0 ? (
                      <p className="py-2 text-xs text-slate-500">No active alerts.</p>
                    ) : (
                      recentAlerts.map((alert) => (
                        <Link
                          key={alert.id}
                          to={`/locations/${alert.locationId}`}
                          className="block rounded-md border border-slate-100 p-2.5 hover:bg-slate-50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <RiskBadge level={alert.riskLevel} />
                            <span className="text-[11px] text-slate-500">
                              {formatRelativeOrClockTime(alert.issuedAt)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs font-semibold text-slate-900">
                            {alert.locationName}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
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
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 md:py-7 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Compact Bottom Navigation */}
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors ${
                    isActive ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-5 w-5 ${isActive ? 'stroke-[2.25] text-teal-700' : 'text-slate-500'}`}
                    />
                    <span>{item.mobileLabel}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
