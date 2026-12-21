import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';

// Mock Leaflet so jsdom tests do not require canvas/tile rendering
vi.mock('leaflet', () => {
  const noopChain = {
    addTo: vi.fn().mockReturnThis(),
    bindTooltip: vi.fn().mockReturnThis(),
    on: vi.fn().mockReturnThis(),
    clearLayers: vi.fn(),
  };
  const mapObj = {
    setView: vi.fn(),
    fitBounds: vi.fn(),
    invalidateSize: vi.fn(),
    remove: vi.fn(),
  };
  return {
    default: {
      map: vi.fn(() => mapObj),
      tileLayer: vi.fn(() => noopChain),
      layerGroup: vi.fn(() => noopChain),
      marker: vi.fn(() => noopChain),
      polyline: vi.fn(() => noopChain),
      divIcon: vi.fn(() => ({})),
      latLngBounds: vi.fn(() => ({})),
    },
  };
});

function createMockFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.includes('/api/weather/forecast')) {
      return new Response(
        JSON.stringify({
          city: 'Pune',
          area_label: 'Pune Central',
          current_temperature_c: 24,
          current_condition: 'Moderate rain',
          current_rainfall_mm_hr: 12.5,
          current_intensity: 'Heavy',
          next_three_hours_total_mm: 30,
          next_six_hours_total_mm: 45,
          increases_waterlogging_risk: true,
          commuter_advisory: 'Heavy spells expected near monitored junctions.',
          last_updated: '2026-12-18T18:00:00+00:00',
          attribution: 'Weather forecast data by Open-Meteo.com',
          hourly: [
            {
              time_label: '23:00',
              precipitation_mm: 12.5,
              rain_mm: 12.5,
              precipitation_probability: 85,
              condition: 'Moderate rain',
              intensity_label: 'Heavy',
            },
            {
              time_label: '00:00',
              precipitation_mm: 10.0,
              rain_mm: 10.0,
              precipitation_probability: 80,
              condition: 'Moderate rain',
              intensity_label: 'Heavy',
            },
          ],
        }),
        { status: 200 },
      );
    }

    if (url.includes('/api/locations')) {
      return new Response(
        JSON.stringify([
          {
            location: {
              id: 'shivajinagar-underpass',
              name: 'Shivajinagar Underpass',
              area: 'Shivajinagar',
              road_segment: 'Underpass lane',
              coordinates: { lat: 18.5306, lng: 73.8482 },
              data_quality: 'demonstration',
              verification_status: 'unverified_example',
            },
            prediction: {
              status: 'available',
              risk_level: 'high',
              predicted_depth_cm: 32.0,
              forecast_period: 'Next 3 hours',
              rainfall_input_mm_hr: 18.0,
              precipitation_probability: 85,
              road_condition: 'High waterlogging risk predicted.',
              recommended_action: 'Avoid underpass.',
              unavailable_reason: null,
              last_updated: '2026-12-18T18:00:00+00:00',
            },
          },
          {
            location: {
              id: 'jm-road-deccan',
              name: 'JM Road – Deccan Gymkhana',
              area: 'Deccan Gymkhana',
              road_segment: 'Bal Gandharva Chowk',
              coordinates: { lat: 18.5196, lng: 73.8415 },
              data_quality: 'demonstration',
              verification_status: 'unverified_example',
            },
            prediction: {
              status: 'available',
              risk_level: 'low',
              predicted_depth_cm: 0.0,
              forecast_period: 'Next 3 hours',
              rainfall_input_mm_hr: 6.0,
              precipitation_probability: 50,
              road_condition: 'Passable with wet-road caution.',
              recommended_action: 'Normal caution.',
              unavailable_reason: null,
              last_updated: '2026-12-18T18:00:00+00:00',
            },
          },
        ]),
        { status: 200 },
      );
    }

    if (url.includes('/api/alerts')) {
      return new Response(
        JSON.stringify([
          {
            id: 'alert-1',
            location_id: 'shivajinagar-underpass',
            location_name: 'Shivajinagar Underpass',
            risk_level: 'high',
            category: 'forecast_prediction',
            description: 'High waterlogging risk predicted near Shivajinagar Underpass.',
            recommended_action: 'Avoid this road if possible.',
            issued_at: '2026-12-18T18:00:00+00:00',
            data_quality: 'demonstration',
          },
        ]),
        { status: 200 },
      );
    }

    if (url.includes('/api/demo/scenarios')) {
      return new Response(
        JSON.stringify([
          {
            id: 'normal',
            label: 'Normal rainfall and adequate drainage',
            rainfall_intensity_mm_hr: 5,
            duration_minutes: 30,
            drainage_scale: 1.25,
            terrain_slope_deg: 1,
            elevation_m: null,
            catchment_scale: 1,
            low_point_scale: 1,
          },
          {
            id: 'heavy-reduced-drainage',
            label: 'Heavy rainfall with reduced drainage capacity',
            rainfall_intensity_mm_hr: 35,
            duration_minutes: 60,
            drainage_scale: 0.55,
            terrain_slope_deg: 0.5,
            elevation_m: null,
            catchment_scale: 1,
            low_point_scale: 1,
          },
        ]),
        { status: 200 },
      );
    }

    if (url.includes('/api/demo/predictions')) {
      const locationId = 'shivajinagar-underpass';
      return new Response(
        JSON.stringify({
          mode: 'demonstration',
          banner: 'DEMONSTRATION DATA - NOT LIVE CONDITIONS',
          scenario_id: 'normal',
          scenario_label: 'Normal rainfall and adequate drainage',
          rainfall_intensity_mm_hr: 5,
          duration_minutes: 30,
          drainage_scale: 1.25,
          terrain_slope_deg: 1,
          elevation_m: null,
          catchment_scale: 1,
          low_point_scale: 1,
          locations: [
            {
              location: {
                id: locationId,
                name: 'Shivajinagar Underpass',
                area: 'Shivajinagar',
                road_segment: 'Underpass lane',
                coordinates: { lat: 18.5306, lng: 73.8482 },
                data_quality: 'demonstration',
                verification_status: 'synthetic_demo',
              },
              prediction: {
                status: 'available',
                risk_level: 'low',
                predicted_depth_cm: 1.2,
                forecast_period: 'Synthetic 30 minute demonstration',
                rainfall_input_mm_hr: 5,
                precipitation_probability: 100,
                road_condition: 'Synthetic low-risk demonstration result.',
                recommended_action: 'Demonstration only.',
                unavailable_reason: null,
                last_updated: '2026-12-18T18:00:00+00:00',
              },
            },
          ],
          technical_note: 'Existing Rational Method and drainage calculations.',
        }),
        { status: 200 },
      );
    }

    if (url.includes('/api/geocoding/search')) {
      return new Response(
        JSON.stringify([
          {
            id: 'place-1',
            label: 'Kothrud, Pune',
            area: 'Kothrud',
            coordinates: { lat: 18.5046, lng: 73.8165 },
            source: 'openrouteservice',
          },
        ]),
        { status: 200 },
      );
    }

    if (url.includes('/api/routes/analyze')) {
      return new Response(
        JSON.stringify({
          origin_label: 'Kothrud',
          destination_label: 'Pune Station',
          recommended_route_id: 'route-safe',
          coverage_notice: 'Only 2 selected Pune locations are monitored.',
          provider_note: null,
          generated_at: '2026-12-18T18:00:00+00:00',
          routes: [
            {
              id: 'route-safe',
              title: 'Via JM Road',
              is_recommended: true,
              via_summary: 'Karve Rd → JM Rd',
              estimated_minutes: 28,
              distance_km: 9.1,
              overall_risk: 'low',
              high_risk_count: 0,
              monitored_locations_near_route: 1,
              encountered_location_ids: ['jm-road-deccan'],
              recommendation_reason: 'Lower predicted risk among the routes evaluated.',
              warning_message: null,
              path_coordinates: [
                [18.5046, 73.8165],
                [18.5289, 73.8744],
              ],
            },
            {
              id: 'route-risky',
              title: 'Via Shivajinagar Underpass',
              is_recommended: false,
              via_summary: 'Karve Rd → Shivajinagar Underpass',
              estimated_minutes: 23,
              distance_km: 8.2,
              overall_risk: 'high',
              high_risk_count: 1,
              monitored_locations_near_route: 1,
              encountered_location_ids: ['shivajinagar-underpass'],
              recommendation_reason: 'Passes near 1 high-risk monitored location.',
              warning_message: 'Passes near Shivajinagar Underpass (High risk).',
              path_coordinates: [
                [18.5046, 73.8165],
                [18.5306, 73.8482],
                [18.5289, 73.8744],
              ],
            },
          ],
        }),
        { status: 200 },
      );
    }

    return new Response(JSON.stringify({ detail: 'Not found' }), { status: 404 });
  });
}

describe('JalPath Frontend Integration & UX', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    window.history.pushState({}, '', '/');
    vi.stubGlobal('fetch', createMockFetch());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders Home screen with weather first, route finder second, and road conditions', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/24°C · Moderate rain in Pune/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: /Find a Route/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Road Conditions/i })).toBeInTheDocument();
  });

  it('shows error state and retries cleanly when weather API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network offline')),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Could not load data/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument();
  });

  it('opens and closes slide-out navigation drawer and toggles dark mode', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/24°C/i)).toBeInTheDocument();
    });

    const menuButton = screen.getByRole('button', { name: /Open navigation menu/i });
    fireEvent.click(menuButton);
    const drawer = screen.getByRole('dialog', { name: /Navigation menu/i });
    expect(drawer).toHaveAttribute('aria-hidden', 'false');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(drawer).toHaveAttribute('aria-hidden', 'true');

    // Toggle dark mode via header button and verify persistence
    const themeToggle = screen.getByRole('button', { name: /Switch to dark mode/i });
    fireEvent.click(themeToggle);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('jalpath-theme-mode')).toBe('dark');
  });

  it('supports location search, route comparison, and route selection', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/24°C/i)).toBeInTheDocument();
    });

    const originInput = screen.getByRole('combobox', { name: /Starting Point/i });
    fireEvent.focus(originInput);
    fireEvent.change(originInput, { target: { value: 'Kot' } });

    await waitFor(() => {
      expect(screen.getByText('Kothrud, Pune')).toBeInTheDocument();
    });

    // Click quick Pune trip to trigger multi-route comparison
    fireEvent.click(screen.getByRole('button', { name: /Kothrud → Pune/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Via JM Road' })).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: 'Via Shivajinagar Underpass' }),
      ).toBeInTheDocument();
    });

    // Select second route card and confirm active selection changes
    const selectButtons = screen.getAllByRole('button', { name: /Select route/i });
    fireEvent.click(selectButtons[0]);
    expect(screen.getByText(/Passes near Shivajinagar Underpass \(High risk\)/i)).toBeInTheDocument();
  });

  it('persists theme selection on Settings page', async () => {
    window.history.pushState({}, '', '/settings');
    render(<App />);

    const darkRadio = await screen.findByRole('radio', { name: /Dark Mode/i });
    fireEvent.click(darkRadio);
    expect(darkRadio).toHaveAttribute('aria-checked', 'true');
    expect(localStorage.getItem('jalpath-theme-mode')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('filters monitored locations on Risk Map page', async () => {
    window.history.pushState({}, '', '/map');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Pune Risk Map/i })).toBeInTheDocument();
    });

    const highFilter = screen.getByRole('button', { name: /High risk \(1\)/i });
    fireEvent.click(highFilter);
    expect(highFilter).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens Demo Mode and keeps the visible demonstration label', async () => {
    window.history.pushState({}, '', '/demo');
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getAllByText(/DEMONSTRATION DATA — NOT LIVE CONDITIONS/i).length,
      ).toBeGreaterThan(0);
    });
    expect(screen.getByRole('heading', { name: /Demonstration Mode/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Predefined scenario/i })).toBeInTheDocument();
    expect(
      screen.getAllByText(/Normal rainfall and adequate drainage/i).length,
    ).toBeGreaterThan(0);
  });
});
