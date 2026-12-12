import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { MonitoredLocation } from '../types/jalpath';
import { PUNE_CENTER } from '../services/mockData';
import { RISK_TOKENS } from '../utils/risk';

export interface MapRouteLayer {
  path: [number, number][];
  variant: 'primary' | 'alternative';
  label?: string;
}

export interface MapEndpoint {
  coords: [number, number];
  label: string;
}

interface PuneMapProps {
  locations: MonitoredLocation[];
  selectedLocationId?: string | null;
  onSelectLocation?: (location: MonitoredLocation) => void;
  routes?: MapRouteLayer[];
  originMarker?: MapEndpoint;
  destinationMarker?: MapEndpoint;
  center?: [number, number];
  zoom?: number;
  fitToBounds?: boolean;
  className?: string;
  ariaLabel?: string;
}

function createRiskMarkerIcon(color: string, borderColor: string, isSelected: boolean): L.DivIcon {
  const size = isSelected ? 24 : 18;
  const ring = isSelected ? 'box-shadow: 0 0 0 4px rgba(15, 118, 110, 0.25);' : '';

  return L.divIcon({
    className: 'jalpath-marker-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;outline:1.5px solid ${borderColor};${ring}cursor:pointer;"></div>`,
  });
}

function createEndpointIcon(text: string, bg: string): L.DivIcon {
  return L.divIcon({
    className: 'jalpath-marker-icon',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${bg};color:#ffffff;border:2px solid #ffffff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(15,23,42,0.35);">${text}</div>`,
  });
}

export function PuneMap({
  locations,
  selectedLocationId = null,
  onSelectLocation,
  routes = [],
  originMarker,
  destinationMarker,
  center = PUNE_CENTER,
  zoom = 13,
  fitToBounds = false,
  className = 'h-[420px] w-full',
  ariaLabel = 'Interactive Pune waterlogging risk map',
}: PuneMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  // Initialize Leaflet map once
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update center/zoom when explicitly changed for detail maps
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitToBounds) return;
    map.setView(center, zoom);
  }, [center, zoom, fitToBounds]);

  // Render markers and routes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    // Draw alternative routes first so primary route renders cleanly on top
    const orderedRoutes = [...routes].sort((a, b) =>
      a.variant === b.variant ? 0 : a.variant === 'alternative' ? -1 : 1,
    );

    orderedRoutes.forEach((route) => {
      if (route.path.length < 2) return;
      const isPrimary = route.variant === 'primary';
      const polyline = L.polyline(route.path, {
        color: isPrimary ? '#0f766e' : '#dc2626',
        weight: isPrimary ? 5 : 3.5,
        opacity: isPrimary ? 0.92 : 0.72,
        dashArray: isPrimary ? undefined : '7, 7',
      });
      if (route.label) {
        polyline.bindTooltip(route.label, { sticky: true });
      }
      polyline.addTo(group);
      route.path.forEach((pt) => boundsPoints.push(pt));
    });

    // Endpoint markers for routes
    if (originMarker) {
      L.marker(originMarker.coords, {
        icon: createEndpointIcon('A', '#0f766e'),
      })
        .bindTooltip(`Start: ${originMarker.label}`, { direction: 'top' })
        .addTo(group);
      boundsPoints.push(originMarker.coords);
    }

    if (destinationMarker) {
      L.marker(destinationMarker.coords, {
        icon: createEndpointIcon('B', '#0f172a'),
      })
        .bindTooltip(`End: ${destinationMarker.label}`, { direction: 'top' })
        .addTo(group);
      boundsPoints.push(destinationMarker.coords);
    }

    // Monitored waterlogging locations
    locations.forEach((loc) => {
      const token = RISK_TOKENS[loc.predictedRisk];
      const isSelected = loc.id === selectedLocationId;
      const latLng: [number, number] = [loc.coordinates.lat, loc.coordinates.lng];

      const marker = L.marker(latLng, {
        icon: createRiskMarkerIcon(token.markerHex, token.markerBorderHex, isSelected),
        zIndexOffset: isSelected ? 500 : 100,
      });

      marker.bindTooltip(`${loc.name} (${token.label})`, {
        direction: 'top',
        offset: [0, -8],
      });

      marker.on('click', () => {
        onSelectRef.current?.(loc);
      });

      marker.addTo(group);
      boundsPoints.push(latLng);
    });

    if (fitToBounds && boundsPoints.length > 0) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [locations, selectedLocationId, routes, originMarker, destinationMarker, fitToBounds]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      className={`overflow-hidden rounded-lg border border-slate-200 bg-slate-100 ${className}`}
    />
  );
}
