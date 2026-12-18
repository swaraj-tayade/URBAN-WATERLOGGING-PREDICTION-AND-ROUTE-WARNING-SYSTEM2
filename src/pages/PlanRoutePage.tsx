import { RouteFinder } from '../components/RouteFinder';

export function PlanRoutePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
          Plan Route
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Compare route options across Pune and choose a path with lower waterlogging risk.
        </p>
      </div>

      <RouteFinder
        initialOrigin="Kothrud (Karve Statue)"
        initialDestination="Pune Railway Station"
      />
    </div>
  );
}
