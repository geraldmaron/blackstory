'use client';

/**
 * Dedicated 3D Savannah MapLibre canvas for `/_studio`.
 * Supports smooth camera presets, interactive nearby site beacons, curved copper proximity arcs,
 * and a crisp SVG cartographic fallback when WebGL is unavailable.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  bindMapResizeLifecycle,
  bindWebGlContextRecovery,
  isWebGlAvailable,
  resizeMapInPlace,
} from '../../lib/map-experience/map-libre-lifecycle';
import type { StudioNearbySite } from './studio-data';
import { buildStudioMapStyle } from './studio-map-style';

void React;

export type StudioCameraPreset = 'sanctuary' | 'district' | 'coast';

export type StudioMapCanvasProps = {
  readonly primaryName: string;
  readonly primaryCoords: readonly [number, number];
  /** Stored public precision (e.g. 'site', 'city', 'neighborhood', 'county', 'state'). */
  readonly precision?: string;
  readonly nearbySites: readonly StudioNearbySite[];
  readonly activeSiteId: string | null;
  /** Hovered/focused nearby site: highlights the pin without moving the camera. */
  readonly hoveredSiteId?: string | null;
  readonly onSelectSite?: (id: string | null) => void;
  readonly preset?: StudioCameraPreset;
  readonly interactive?: boolean;
  readonly className?: string;
};

const EXACT_PRECISIONS = new Set(['exact', 'site', 'address', 'institution']);
const AREA_PRECISIONS = new Set([
  'area',
  'campus',
  'city',
  'neighborhood',
  'county',
  'state',
  'country',
  'region',
  'district',
  'corridor',
  'locality',
]);

/** True when stored precision represents an area rather than a building or street-level site (P-03). */
export function isAreaPrecision(precision?: string): boolean {
  if (!precision) return false;
  const normalized = precision.trim().toLowerCase();
  if (EXACT_PRECISIONS.has(normalized)) return false;
  return AREA_PRECISIONS.has(normalized);
}

/** Maximum camera zoom permitted for the given precision so area records never look like building pins. */
export function maxZoomForPrecision(precision?: string): number {
  if (!isAreaPrecision(precision)) return 18;
  const normalized = precision!.trim().toLowerCase();
  if (normalized === 'campus') return 13.5;
  if (normalized === 'neighborhood' || normalized === 'district' || normalized === 'corridor') {
    return 12.5;
  }
  if (normalized === 'county') return 9.5;
  if (normalized === 'state' || normalized === 'region' || normalized === 'country') return 7.5;
  return 11.2;
}

/** Translucent area ring radius in meters, scaled to the stored precision band. */
export function areaRingRadiusMeters(precision?: string): number {
  const normalized = precision?.trim().toLowerCase() ?? 'city';
  if (normalized === 'campus') return 450;
  if (normalized === 'neighborhood' || normalized === 'district' || normalized === 'corridor') {
    return 1200;
  }
  if (normalized === 'county') return 14000;
  if (normalized === 'state' || normalized === 'region' || normalized === 'country') return 45000;
  return 3500;
}

const PRESET_VIEWS: Readonly<
  Record<
    StudioCameraPreset,
    { readonly zoom: number; readonly pitch: number; readonly bearing: number }
  >
> = {
  sanctuary: { zoom: 16.1, pitch: 62, bearing: -24 },
  district: { zoom: 13.8, pitch: 52, bearing: -14 },
  coast: { zoom: 11.4, pitch: 44, bearing: 10 },
};

/** Resolve camera parameters for a preset, capped to area scale for area-level precisions. */
export function cameraViewForPreset(
  preset: StudioCameraPreset,
  precision?: string,
): { readonly zoom: number; readonly pitch: number; readonly bearing: number } {
  const base = PRESET_VIEWS[preset];
  if (!isAreaPrecision(precision)) return base;
  const cap = maxZoomForPrecision(precision);
  return {
    zoom: Math.min(base.zoom, cap),
    pitch: cap <= 10 ? 24 : Math.min(base.pitch, 42),
    bearing: base.bearing,
  };
}

/** Build a circular polygon around `[lng, lat]` for either the 3D sanctuary shaft or a P-03 area ring. */
function beaconPolygon(
  center: readonly [number, number],
  radiusMeters: number,
  steps = 20,
): [number, number][] {
  const latRad = (center[1] * Math.PI) / 180;
  const dLat = radiusMeters / 111320;
  const dLng = radiusMeters / (111320 * Math.cos(latRad));
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    ring.push([center[0] + Math.cos(theta) * dLng, center[1] + Math.sin(theta) * dLat]);
  }
  return ring;
}

/** Curved quadratic arc between origin and target for geographic proximity visualization. */
function buildArcCoordinates(
  from: readonly [number, number],
  to: readonly [number, number],
  segments = 36,
): [number, number][] {
  const mx = (from[0] + to[0]) / 2;
  const my = (from[1] + to[1]) / 2;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 0.001;
  // Offset perpendicular to chord so the arc lifts cleanly across the street grid
  const curve = Math.min(len * 0.28, 0.032);
  const cx = mx - (dy / len) * curve;
  const cy = my + (dx / len) * curve;

  const pts: [number, number][] = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const inv = 1 - t;
    pts.push([
      inv * inv * from[0] + 2 * inv * t * cx + t * t * to[0],
      inv * inv * from[1] + 2 * inv * t * cy + t * t * to[1],
    ]);
  }
  return pts;
}

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function StudioMapCanvas({
  primaryName,
  primaryCoords,
  precision,
  nearbySites,
  activeSiteId,
  hoveredSiteId = null,
  onSelectSite,
  preset = 'sanctuary',
  interactive = true,
  className = '',
}: StudioMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const readyRef = useRef(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const areaMode = isAreaPrecision(precision);
  const maxZoom = maxZoomForPrecision(precision);

  // Mount MapLibre 3D instance once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!isWebGlAvailable()) {
      setStatus('fallback');
      return;
    }

    let cancelled = false;
    let map: MapLibreMap | null = null;
    let resizeLifecycle: { disconnect(): void } | null = null;
    let contextRecovery: { disconnect(): void } | null = null;

    void (async () => {
      try {
        const gl = (await import('maplibre-gl')).default;
        if (cancelled) return;

        const initial = cameraViewForPreset(preset, precision);
        map = new gl.Map({
          container,
          style: buildStudioMapStyle(),
          center: [primaryCoords[0], primaryCoords[1]],
          zoom: initial.zoom,
          pitch: initial.pitch,
          bearing: initial.bearing,
          minZoom: areaMode ? 5 : 9,
          maxZoom,
          maxPitch: areaMode ? 50 : 75,
          interactive,
          attributionControl: { compact: true },
          canvasContextAttributes: { antialias: true },
        });

        const live = map;
        mapRef.current = live;

        resizeLifecycle = bindMapResizeLifecycle(container, () => resizeMapInPlace(live));
        contextRecovery = bindWebGlContextRecovery(
          live.getCanvas(),
          () => {
            if (!cancelled) setStatus('fallback');
          },
          () => {
            if (!cancelled) resizeMapInPlace(live);
          },
        );

        live.once('load', () => {
          if (cancelled) return;
          readyRef.current = true;

          const primarySrc = live.getSource('studio-primary') as GeoJSONSource | undefined;
          primarySrc?.setData({
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [primaryCoords[0], primaryCoords[1]] },
                properties: { name: primaryName },
              },
            ],
          });

          const beamSrc = live.getSource('studio-beam') as GeoJSONSource | undefined;
          if (areaMode) {
            beamSrc?.setData({ type: 'FeatureCollection', features: [] });
            live.setLayoutProperty('studio-primary-pin', 'visibility', 'none');
            live.setLayoutProperty('studio-primary-pool', 'visibility', 'none');
            live.setLayoutProperty('studio-primary-label', 'text-anchor', 'center');
            live.setLayoutProperty('studio-primary-label', 'text-offset', [0, 0]);

            const ringRadius = areaRingRadiusMeters(precision);
            live.addSource('studio-area-ring', {
              type: 'geojson',
              data: {
                type: 'FeatureCollection',
                features: [
                  {
                    type: 'Feature',
                    geometry: {
                      type: 'Polygon',
                      coordinates: [beaconPolygon(primaryCoords, ringRadius, 64)],
                    },
                    properties: { name: primaryName, precision: precision ?? 'area' },
                  },
                ],
              },
            });
            live.addLayer(
              {
                id: 'studio-area-ring-fill',
                type: 'fill',
                source: 'studio-area-ring',
                paint: {
                  'fill-color': '#D68149',
                  'fill-opacity': 0.14,
                },
              },
              'studio-primary-label',
            );
            live.addLayer(
              {
                id: 'studio-area-ring-stroke',
                type: 'line',
                source: 'studio-area-ring',
                paint: {
                  'line-color': '#D68149',
                  'line-width': 2.2,
                  'line-opacity': 0.85,
                },
              },
              'studio-primary-label',
            );
          } else {
            beamSrc?.setData({
              type: 'FeatureCollection',
              features: [
                {
                  type: 'Feature',
                  geometry: { type: 'Polygon', coordinates: [beaconPolygon(primaryCoords, 9)] },
                  properties: { halo: 0, h: 115 },
                },
                {
                  type: 'Feature',
                  geometry: { type: 'Polygon', coordinates: [beaconPolygon(primaryCoords, 22)] },
                  properties: { halo: 1, h: 95 },
                },
              ],
            });
          }

          const nearbySrc = live.getSource('studio-nearby') as GeoJSONSource | undefined;
          nearbySrc?.setData({
            type: 'FeatureCollection',
            features: nearbySites.map((site) => ({
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [site.coords[0], site.coords[1]] },
              properties: { id: site.id, name: site.name, active: site.id === activeSiteId },
            })),
          });

          const credit = container.querySelector('.maplibregl-ctrl-attrib');
          credit?.classList.remove('maplibregl-compact-show');
          credit?.removeAttribute('open');

          if (onSelectSite) {
            live.on('click', 'studio-nearby-dot', (e) => {
              const id = e.features?.[0]?.properties?.id;
              if (typeof id === 'string') onSelectSite(id);
            });
            live.on('mouseenter', 'studio-nearby-dot', () => {
              live.getCanvas().style.cursor = 'pointer';
            });
            live.on('mouseleave', 'studio-nearby-dot', () => {
              live.getCanvas().style.cursor = '';
            });
          }

          setStatus('ready');
        });
      } catch {
        if (!cancelled) setStatus('fallback');
      }
    })();

    return () => {
      cancelled = true;
      readyRef.current = false;
      resizeLifecycle?.disconnect();
      contextRecovery?.disconnect();
      map?.remove();
      mapRef.current = null;
    };
    // Mount once per container lifecycle
  }, []);

  // Sync preset camera changes when no site is hovered/selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current || activeSiteId) return;
    const view = cameraViewForPreset(preset, precision);
    if (reducedMotion()) {
      map.jumpTo({
        center: [primaryCoords[0], primaryCoords[1]],
        zoom: view.zoom,
        pitch: view.pitch,
        bearing: view.bearing,
      });
    } else {
      map.easeTo({
        center: [primaryCoords[0], primaryCoords[1]],
        zoom: view.zoom,
        pitch: view.pitch,
        bearing: view.bearing,
        duration: 950,
      });
    }
  }, [preset, precision, primaryCoords, activeSiteId]);

  // Sync hovered/active pin highlight without moving the camera
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const nearbySrc = map.getSource('studio-nearby') as GeoJSONSource | undefined;
    nearbySrc?.setData({
      type: 'FeatureCollection',
      features: nearbySites.map((site) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [site.coords[0], site.coords[1]] },
        properties: {
          id: site.id,
          name: site.name,
          active: site.id === activeSiteId || site.id === hoveredSiteId,
        },
      })),
    });
  }, [activeSiteId, hoveredSiteId, nearbySites]);

  // Sync active nearby site arc + camera choreography (explicit selection only, never hover)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;

    const arcSrc = map.getSource('studio-arc') as GeoJSONSource | undefined;
    const target = nearbySites.find((site) => site.id === activeSiteId);

    if (!target) {
      arcSrc?.setData({ type: 'FeatureCollection', features: [] });
      const view = cameraViewForPreset(preset, precision);
      if (reducedMotion()) {
        map.jumpTo({
          center: [primaryCoords[0], primaryCoords[1]],
          zoom: view.zoom,
          pitch: view.pitch,
          bearing: view.bearing,
        });
      } else {
        map.easeTo({
          center: [primaryCoords[0], primaryCoords[1]],
          zoom: view.zoom,
          pitch: view.pitch,
          bearing: view.bearing,
          duration: 850,
        });
      }
      return;
    }

    arcSrc?.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: buildArcCoordinates(primaryCoords, target.coords),
          },
          properties: { name: target.name, miles: target.miles },
        },
      ],
    });

    const midLng = (primaryCoords[0] + target.coords[0]) / 2;
    const midLat = (primaryCoords[1] + target.coords[1]) / 2;
    const rawZoom =
      target.miles < 1.8 ? 14.3 : target.miles < 4.5 ? 12.7 : target.miles < 8.5 ? 11.6 : 10.9;
    const zoom = Math.min(rawZoom, maxZoom);

    if (reducedMotion()) {
      map.jumpTo({ center: [midLng, midLat], zoom, pitch: areaMode ? 36 : 54, bearing: -16 });
    } else {
      map.flyTo({
        center: [midLng, midLat],
        zoom,
        pitch: areaMode ? 36 : 56,
        bearing: target.bearingDeg > 180 ? -24 : 18,
        speed: 1.15,
        curve: 1.25,
        essential: true,
      });
    }
  }, [activeSiteId, nearbySites, primaryCoords, preset, precision, maxZoom, areaMode]);

  const activeSite = nearbySites.find((s) => s.id === activeSiteId);

  return (
    <div
      className={`st-map-shell ${className}`}
      data-status={status}
      data-precision={precision ?? 'exact'}
      data-precision-mark={areaMode ? 'ring' : 'dot'}
    >
      <div
        ref={containerRef}
        className="st-map-canvas"
        role="region"
        aria-label={
          areaMode ? `Area map centered on ${primaryName}` : `3D map centered on ${primaryName}`
        }
      />

      {status === 'fallback' ? (
        <div className="st-map-fallback" aria-label={`Coordinate diagram for ${primaryName}`}>
          <svg viewBox="0 0 600 420" className="st-map-fallback__svg" aria-hidden="true">
            <defs>
              <radialGradient id="st-beacon-fall" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#D68149" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#D68149" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="600" height="420" fill="#0C0C0C" />
            <circle
              cx="300"
              cy="210"
              r="155"
              fill="none"
              stroke="rgba(233,191,133,0.14)"
              strokeWidth="1"
            />
            <circle
              cx="300"
              cy="210"
              r="95"
              fill="none"
              stroke="rgba(233,191,133,0.22)"
              strokeWidth="1"
            />
            <line
              x1="80"
              y1="210"
              x2="520"
              y2="210"
              stroke="rgba(247,243,238,0.1)"
              strokeWidth="1"
            />
            <line
              x1="300"
              y1="30"
              x2="300"
              y2="390"
              stroke="rgba(247,243,238,0.1)"
              strokeWidth="1"
            />
            {areaMode ? (
              <circle
                cx="300"
                cy="210"
                r="68"
                fill="rgba(214, 129, 73, 0.16)"
                stroke="#D68149"
                strokeWidth="2.5"
                data-precision-mark="ring"
              />
            ) : (
              <>
                <circle cx="300" cy="210" r="72" fill="url(#st-beacon-fall)" />
                <circle
                  cx="300"
                  cy="210"
                  r="7"
                  fill="#F7F3EE"
                  stroke="#D68149"
                  strokeWidth="3"
                  data-precision-mark="dot"
                />
              </>
            )}
          </svg>
          <div className="st-map-fallback__meta">
            <span>{primaryName}</span>
            <span>
              {primaryCoords[1].toFixed(4)}° N, {Math.abs(primaryCoords[0]).toFixed(4)}° W
            </span>
          </div>
        </div>
      ) : null}

      {activeSite ? (
        <div className="st-map-arc-readout" aria-live="polite">
          <span className="st-map-arc-readout__label">Geographic proximity</span>
          <strong className="st-map-arc-readout__name">{activeSite.name}</strong>
          <span className="st-map-arc-readout__meta">
            {activeSite.miles.toFixed(1)} mi {activeSite.cardinal} · {activeSite.era}
          </span>
        </div>
      ) : null}
    </div>
  );
}
