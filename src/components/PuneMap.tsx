import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { MonitoredLocation, RiskLevel } from '../types/jalpath';
import { PUNE_CENTER } from '../services/mockData';
import { RISK_TOKENS } from '../utils/risk';

export interface MapRouteLayer {
  id: string;
  path: [number, number][];
  risk: RiskLevel;
  isSelected: boolean;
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
  onSelectRoute?: (routeId: string) => void;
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
  const ring = isSelected ? 'box-shadow: 0 0 0 4px rgba(15, 118, 110, 0.3);' : '';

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

function getRouteStrokeStyle(route: MapRouteLayer): L.PolylineOptions {
  if (route.isSelected) {
    return {
      color: route.risk === 'high' ? '#dc2626' : '#0f766e',
      weight: 6,
      opacity: 0.96,
    };
  }

  const unselectedColor =
    route.risk === 'high' ? '#ef4444' : route.risk === 'medium' ? '#f59e0b' : '#64748b';

  return {
    color: unselectedColor,
    weight: 3.5,
    opacity: 0.65,
    dashArray: '6, 6',
  };
}

export function PuneMap({
  locations,
  selectedLocationId = null,
  onSelectLocation,
  routes = [],
  onSelectRoute,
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
  const onSelectLocationRef = useRef(onSelectLocation);
  const onSelectRouteRef = useRef(onSelectRoute);
  const hasFitRouteBoundsRef = useRef<string>('');

  onSelectLocationRef.current = onSelectLocation;
  onSelectRouteRef.current = onSelectRoute;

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

    // Draw unselected routes first so the selected route renders cleanly on top
    const orderedRoutes = [...routes].sort((a, b) => Number(a.isSelected) - Number(b.isSelected));

    orderedRoutes.forEach((route) => {
      if (route.path.length < 2) return;
      const polyline = L.polyline(route.path, getRouteStrokeStyle(route));

      if (route.label) {
        polyline.bindTooltip(route.label, { sticky: true });
      }

      if (onSelectRouteRef.current) {
        polyline.on('click', () => {
          onSelectRouteRef.current?.(route.id);
        });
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
        onSelectLocationRef.current?.(loc);
      });

      marker.addTo(group);
      boundsPoints.push(latLng);
    });

    const routeSignature = routes.map((r) => r.id).join('|') + `:${locations.length}`;
    if (fitToBounds && boundsPoints.length > 0 && hasFitRouteBoundsRef.current !== routeSignature) {
      hasFitRouteBoundsRef.current = routeSignature;
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [locations, selectedLocationId, routes, originMarker, destinationMarker, fitToBounds]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      className={`overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 ${className}`}
    />
  );
}
