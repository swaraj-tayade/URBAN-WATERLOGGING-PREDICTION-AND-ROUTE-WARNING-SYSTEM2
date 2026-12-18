import { useEffect, useId, useRef, useState } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import { routingService } from '../services/routingService';
import type { Coordinates, LocationSuggestion } from '../types/jalpath';

interface LocationInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSelectCoordinates?: (coords: Coordinates | null) => void;
  placeholder?: string;
  allowCurrentLocation?: boolean;
  onCurrentLocationError?: (message: string | null) => void;
}

export function LocationInput({
  label,
  value,
  onChange,
  onSelectCoordinates,
  placeholder,
  allowCurrentLocation = false,
  onCurrentLocationError,
}: LocationInputProps) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [searchNote, setSearchNote] = useState<string | null>(null);
  const [detectingLocation, setDetectingLocation] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      routingService
        .searchLocationSuggestions(value)
        .then((items) => {
          if (!cancelled) {
            setSuggestions(items);
            setSearchNote(null);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setSuggestions([]);
            setSearchNote(err instanceof Error ? err.message : 'Place search unavailable.');
          }
        });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, isOpen]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleUseCurrentLocation = async () => {
    onCurrentLocationError?.(null);
    setDetectingLocation(true);
    try {
      const detected = await routingService.resolveCurrentLocation();
      onChange(detected.label);
      onSelectCoordinates?.(detected.coordinates);
      setIsOpen(false);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to detect your current location.';
      onCurrentLocationError?.(message);
    } finally {
      setDetectingLocation(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
        >
          {label}
        </label>

        {allowCurrentLocation && (
          <button
            type="button"
            onClick={() => void handleUseCurrentLocation()}
            disabled={detectingLocation}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 transition-colors hover:text-teal-800 disabled:opacity-60 dark:text-teal-400 dark:hover:text-teal-300"
          >
            <LocateFixed className={`h-3.5 w-3.5 ${detectingLocation ? 'animate-pulse' : ''}`} />
            {detectingLocation ? 'Detecting...' : 'Use current location'}
          </button>
        )}
      </div>

      <input
        id={inputId}
        type="text"
        value={value}
        onFocus={() => setIsOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          onSelectCoordinates?.(null);
          setIsOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setIsOpen(false);
          }
        }}
        role="combobox"
        aria-expanded={isOpen && (suggestions.length > 0 || Boolean(searchNote))}
        aria-controls={listboxId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder={placeholder}
        className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500 dark:focus:ring-teal-500"
      />

      {isOpen && (suggestions.length > 0 || searchNote) && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="animate-dropdown-enter absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {searchNote ? (
            <li className="px-3 py-2 text-xs text-amber-800 dark:text-amber-300">{searchNote}</li>
          ) : (
            suggestions.map((item) => (
              <li key={item.id} role="option" aria-selected={value === item.label}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange(item.label);
                    onSelectCoordinates?.(item.coordinates);
                    setIsOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-slate-800 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span className="flex items-center gap-2 truncate">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                    {item.area}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
