/**
 * Day/Night Atlas basemap style for the native map (`docs/ui/patterns-place-map.md`,
 * `docs/ui/DESIGN.md` §7.1), aligned with `apps/web/src/app/map/explore-style.ts`.
 *
 * Every color here comes from `plateForScheme(colorScheme)` over the generated
 * `@/ui` brand tokens (`mapColors.light` / `mapColors.dark`). Light theme renders
 * the Day Atlas (archival paper land, stone-sand water, ink waterlines and type);
 * dark theme renders the Night Atlas (charcoal land, ink-black water, paper
 * waterlines and type).
 *
 * Tile sources (in priority order when basemap is enabled):
 *  1. Self-hosted Protomaps PMTiles (`pmtiles://...`) when configured
 *  2. OpenFreeMap vector TileJSON (web Explore parity) — default
 *  3. Kill-switch / tests: land canvas only, zero tile sources
 *
 * DIGNITY INVARIANT: no `heatmap` layer and no density-keyed color ramps.
 * `assertNoHeatmapRegister` is enforced by `mapStyle.test.ts`.
 */
import {
  DEFAULT_MAP_GLYPHS_URL,
  DEFAULT_OPENFREEMAP_TILE_SOURCE_URL,
  MAP_LABEL_TEXT_FONT,
  OSM_ATTRIBUTION,
} from './mapConfig';
import {
  clusterRadiusStepExpression,
  plateForScheme,
  type MapColorScheme,
  type MapPlate,
} from './dignity-palette';

export {
  ENTITY_POINT_LAYER_STYLE,
  ENTITY_HALO_LAYER_STYLE,
  ENTITY_EVENT_GLYPH_LAYER_STYLE,
  ENTITY_SELECTED_LAYER_STYLE,
  ENTITY_SELECTED_INNER_LAYER_STYLE,
  ENTITY_CLUSTER_LAYER_STYLE,
  kindColorExpression,
  precisionPinLayerStyle,
  precisionSelectedLayerStyle,
  placeTokenHitLayerStyle,
  placeTokenLabelLayerStyle,
  placeLeaderLayerStyle,
} from './entity-paint';
export {
  MARKER_RADIUS_MIN as ENTITY_POINT_RADIUS_MIN,
  MARKER_RADIUS_MAX as ENTITY_POINT_RADIUS_MAX,
} from './marker-size';

/** Place-token hit circle radius expression (3 steps by count, matching web). */
export const ENTITY_CLUSTER_RADIUS_EXPR = clusterRadiusStepExpression();

/** @deprecated Use precision mark radius constants in `entity-paint.ts`. */
export const ENTITY_POINT_RADIUS = 6;
/** @deprecated Selection scales the record's own shape 1.6x in `entity-paint.ts`. */
export const ENTITY_SELECTED_RADIUS = 10;

/** Minimal MapLibre style shape we build; passed to <Map mapStyle> as JSON. */
export type MapStyleSpec = {
  readonly version: 8;
  readonly name: string;
  readonly sources: Record<string, unknown>;
  readonly layers: readonly Record<string, unknown>[];
  /**
   * Absolute HTTPS glyphs template. Always set so symbol layers (place tokens,
   * city/state labels) never fail with an empty URL on MapLibre Native.
   */
  readonly glyphs: string;
};

export type BuildBasemapStyleInput = {
  /**
   * When false, returns the points-only plate canvas (kill-switch / tests).
   * Defaults to true.
   */
  readonly basemapEnabled?: boolean;
  /** PMTiles archive URL (the configured CDN), or null to use vector tiles. */
  readonly pmtilesUrl?: string | null;
  /**
   * OpenFreeMap-compatible vector TileJSON URL. Used when `pmtilesUrl` is null
   * and basemap is enabled. Defaults to OpenFreeMap planet.
   */
  readonly vectorTileUrl?: string | null;
  /**
   * Glyphs endpoint for label rendering. Defaults to OpenFreeMap fonts.
   * Blank/null/undefined -> DEFAULT_MAP_GLYPHS_URL (never omit or empty-string).
   */
  readonly glyphsUrl?: string | null;
  /** Active color scheme: Day Atlas (`light`) or Night Atlas (`dark`). Defaults to `dark`. */
  readonly colorScheme?: MapColorScheme;
};

/**
 * Engraved atlas waterlines inside sea coasts (web `explore-style.ts` parity):
 * two hairlines offset into the ocean, fading in above continental scale and
 * stepping out before marsh/inlet zoom where offset lines clump.
 */
const WATERLINES = [
  { id: 'waterline-inner', offset: 2, opacity: 1 },
  { id: 'waterline-outer', offset: 5, opacity: 0.7 },
] as const;

const WATERLINE_MIN_ZOOM = 3.4;
const WATERLINE_MAX_ZOOM = 5.5;

/** Resolve a usable glyphs template; never returns empty. */
function resolveGlyphsUrl(glyphsUrl: string | null | undefined): string {
  const trimmed = (glyphsUrl ?? '').trim();
  if (!trimmed) return DEFAULT_MAP_GLYPHS_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_MAP_GLYPHS_URL;
    }
    return trimmed;
  } catch {
    return DEFAULT_MAP_GLYPHS_URL;
  }
}

function resolveVectorTileUrl(vectorTileUrl: string | null | undefined): string {
  const trimmed = (vectorTileUrl ?? '').trim();
  if (!trimmed) return DEFAULT_OPENFREEMAP_TILE_SOURCE_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_OPENFREEMAP_TILE_SOURCE_URL;
    }
    return trimmed;
  } catch {
    return DEFAULT_OPENFREEMAP_TILE_SOURCE_URL;
  }
}

function makeBackgroundLayer(plate: MapPlate): Record<string, unknown> {
  return {
    id: 'background',
    type: 'background',
    paint: { 'background-color': plate.land },
  };
}

/**
 * Shared Day/Night Atlas cartography layers for OpenMapTiles-compatible sources
 * (OpenFreeMap). Matches `apps/web/src/app/map/explore-style.ts`: flat paper or
 * charcoal land, stone-sand or ink water, engraved ocean waterlines, crisp
 * country vs. state boundaries, quiet highways and streets, and flat-halo labels.
 */
function openMapTilesArchiveLayers(
  sourceId: string,
  plate: MapPlate,
): readonly Record<string, unknown>[] {
  return [
    makeBackgroundLayer(plate),
    {
      id: 'landcover',
      type: 'fill',
      source: sourceId,
      'source-layer': 'landcover',
      paint: {
        'fill-color': plate.landcover,
        'fill-opacity': 0.22,
      },
    },
    {
      id: 'water',
      type: 'fill',
      source: sourceId,
      'source-layer': 'water',
      paint: { 'fill-color': plate.ocean },
    },
    ...WATERLINES.map(({ id, offset, opacity }) => ({
      id,
      type: 'line',
      source: sourceId,
      'source-layer': 'water',
      filter: ['==', ['get', 'class'], 'ocean'],
      maxzoom: WATERLINE_MAX_ZOOM,
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': plate.waterline,
        'line-width': 0.6,
        'line-offset': offset,
        'line-opacity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          WATERLINE_MIN_ZOOM,
          0,
          WATERLINE_MIN_ZOOM + 0.6,
          opacity,
        ],
      },
    })),
    {
      // Polygon outlines from the water layer for crisp coast/lake separation.
      id: 'coastline',
      type: 'line',
      source: sourceId,
      'source-layer': 'water',
      paint: {
        'line-color': plate.coastline,
        'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.6, 4, 0.9, 7, 1.15],
        'line-opacity': 0.85,
      },
    },
    {
      // Country borders: solid and heavier than state hairlines (web `plate-boundary-country`).
      id: 'country-boundaries',
      type: 'line',
      source: sourceId,
      'source-layer': 'boundary',
      filter: [
        'all',
        ['<=', ['to-number', ['coalesce', ['get', 'admin_level'], 99]], 2],
        ['!=', ['get', 'maritime'], 1],
      ],
      paint: {
        'line-color': plate.countryBounds,
        'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.9, 8, 1.8],
      },
    },
    {
      // State boundaries: quieter dashed/thin hairline under the archive marks.
      id: 'admin-boundaries',
      type: 'line',
      source: sourceId,
      'source-layer': 'boundary',
      filter: [
        'all',
        ['>', ['to-number', ['coalesce', ['get', 'admin_level'], 99]], 2],
        ['<=', ['to-number', ['coalesce', ['get', 'admin_level'], 99]], 4],
        ['!=', ['get', 'maritime'], 1],
      ],
      paint: {
        'line-color': plate.stateBounds,
        'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.55, 6, 0.85, 9, 1.1],
        'line-opacity': 0.82,
      },
    },
    {
      // Major highways (z6..z8) before local streets take over (web `plate-road`).
      id: 'plate-road',
      type: 'line',
      source: sourceId,
      'source-layer': 'transportation',
      minzoom: 6,
      maxzoom: 8,
      filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': plate.road,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.4, 8, 0.9],
      },
    },
    {
      id: 'streets-casing',
      type: 'line',
      source: sourceId,
      'source-layer': 'transportation',
      minzoom: 8,
      filter: ['all', ['!=', ['get', 'class'], 'ferry'], ['!=', ['get', 'brunnel'], 'tunnel']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': plate.streetCasing,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.1, 11, 2.0, 12, 2.6],
      },
    },
    {
      // Quiet local street network (web `streetLight` / `streetDark`).
      id: 'streets',
      type: 'line',
      source: sourceId,
      'source-layer': 'transportation',
      minzoom: 8,
      filter: ['all', ['!=', ['get', 'class'], 'ferry'], ['!=', ['get', 'brunnel'], 'tunnel']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': plate.street,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.55, 11, 1.0, 12, 1.4],
      },
    },
    ...(plate.scheme === 'dark'
      ? [
          {
            // Warm copper arterial accent matching web `night-style.ts` (kept faint under record lights).
            id: 'arterial-warm',
            type: 'line',
            source: sourceId,
            'source-layer': 'transportation',
            minzoom: 9,
            filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#D68149',
              'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.14, 12, 0.28],
              'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.7, 12, 1.5],
            },
          },
          {
            // 3D extruded city blocks at street zoom (web `night-style.ts` `building` parity).
            id: 'buildings-3d',
            type: 'fill-extrusion',
            source: sourceId,
            'source-layer': 'building',
            minzoom: 12,
            filter: ['!=', ['get', 'hide_3d'], true],
            paint: {
              'fill-extrusion-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'render_height'], 6],
                0,
                '#1F1A16',
                30,
                '#2E251F',
                120,
                '#45362C',
                300,
                '#614B3C',
              ],
              'fill-extrusion-height': [
                'interpolate',
                ['linear'],
                ['zoom'],
                12,
                0,
                12.5,
                ['coalesce', ['get', 'render_height'], 6],
              ],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
              'fill-extrusion-opacity': 0.9,
            },
          },
        ]
      : []),
    {
      // Quiet basemap state labels sit below our Place Tokens in MapLibre's collision
      // stack: states carrying a Place Token claim the spot first, while zero-count
      // states keep quiet orientation labels.
      id: 'place-state',
      type: 'symbol',
      source: sourceId,
      'source-layer': 'place',
      maxzoom: 7,
      filter: ['==', ['get', 'class'], 'state'],
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': [...MAP_LABEL_TEXT_FONT],
        'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 4, 11, 6, 11],
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.06,
        'text-max-width': 8,
        'text-padding': 4,
        'text-allow-overlap': false,
        'text-optional': false,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 99],
      },
      paint: {
        'text-color': plate.placeLabel,
        'text-halo-color': plate.placeLabelHalo,
        'text-halo-width': 1.25,
        'text-opacity': 0.72,
      },
    },
    {
      id: 'place-city',
      type: 'symbol',
      source: sourceId,
      'source-layer': 'place',
      minzoom: 4.5,
      maxzoom: 12,
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': [...MAP_LABEL_TEXT_FONT],
        'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 9, 12, 12, 13],
        'text-max-width': 8,
        'text-allow-overlap': false,
        'text-optional': true,
      },
      paint: {
        'text-color': plate.placeLabelHi,
        'text-halo-color': plate.placeLabelHalo,
        'text-halo-width': 1.25,
        'text-opacity': ['interpolate', ['linear'], ['zoom'], 4.5, 0.45, 7, 0.72, 10, 0.88],
      },
    },
    {
      id: 'street-label',
      type: 'symbol',
      source: sourceId,
      'source-layer': 'transportation_name',
      minzoom: 11,
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': [...MAP_LABEL_TEXT_FONT],
        'text-size': 11,
        'symbol-placement': 'line',
        'text-max-angle': 30,
        'text-optional': true,
      },
      paint: {
        'text-color': plate.streetLabel,
        'text-halo-color': plate.placeLabelHalo,
        'text-halo-width': 1,
      },
    },
  ];
}

/** Protomaps PMTiles archive layers (land/water/admin) — leaner than OpenFreeMap. */
function pmtilesArchiveLayers(
  sourceId: string,
  plate: MapPlate,
): readonly Record<string, unknown>[] {
  return [
    makeBackgroundLayer(plate),
    {
      id: 'water',
      type: 'fill',
      source: sourceId,
      'source-layer': 'water',
      paint: { 'fill-color': plate.ocean },
    },
    {
      id: 'coastline',
      type: 'line',
      source: sourceId,
      'source-layer': 'water',
      paint: {
        'line-color': plate.coastline,
        'line-width': 0.9,
        'line-opacity': 0.85,
      },
    },
    {
      id: 'admin-boundaries',
      type: 'line',
      source: sourceId,
      'source-layer': 'boundaries',
      paint: {
        'line-color': plate.stateBounds,
        'line-width': 0.75,
        'line-opacity': 0.8,
      },
    },
  ];
}

/**
 * Builds the Day or Night Atlas basemap style. Prefer PMTiles when configured;
 * otherwise OpenFreeMap vector tiles (web Explore parity).
 */
export function buildBasemapStyle({
  basemapEnabled = true,
  pmtilesUrl = null,
  vectorTileUrl = null,
  glyphsUrl,
  colorScheme = 'dark',
}: BuildBasemapStyleInput): MapStyleSpec {
  const glyphs = resolveGlyphsUrl(glyphsUrl);
  const plate = plateForScheme(colorScheme);
  const themeTag = colorScheme === 'light' ? 'day-atlas' : 'night-atlas';

  if (!basemapEnabled) {
    return {
      version: 8,
      name: `blackstory-${themeTag}-demo`,
      glyphs,
      sources: {},
      layers: [makeBackgroundLayer(plate)],
    };
  }

  if (pmtilesUrl) {
    return {
      version: 8,
      name: `blackstory-${themeTag}-pmtiles`,
      glyphs,
      sources: {
        basemap: {
          type: 'vector',
          url: `pmtiles://${pmtilesUrl}`,
          attribution: OSM_ATTRIBUTION,
        },
      },
      layers: [...pmtilesArchiveLayers('basemap', plate)],
    };
  }

  const tileUrl = resolveVectorTileUrl(vectorTileUrl);
  return {
    version: 8,
    name: `blackstory-${themeTag}-openfreemap`,
    glyphs,
    sources: {
      basemap: {
        type: 'vector',
        url: tileUrl,
        attribution: `${OSM_ATTRIBUTION} · OpenFreeMap · OpenMapTiles`,
      },
    },
    layers: [...openMapTilesArchiveLayers('basemap', plate)],
  };
}

function isDensityKeyedColorRamp(color: unknown): boolean {
  if (!Array.isArray(color)) return false;
  const json = JSON.stringify(color);
  if (json.includes('point_count') || json.includes('density') || json.includes('heatmap')) {
    return true;
  }
  if (json.includes('shade') || json.includes('kindFamily') || json.includes('mapTone')) {
    return false;
  }
  if (color[0] === 'interpolate' || color[0] === 'step') {
    const input = JSON.stringify(color[2] ?? '');
    if (/count|density|heatmap/.test(input)) return true;
  }
  return false;
}

/**
 * Dignity guard: no heatmap layer and no density-keyed color ramps on entity points.
 */
export function assertNoHeatmapRegister(
  style: MapStyleSpec,
  pointPaint: Record<string, unknown>,
): void {
  for (const layer of style.layers) {
    if ((layer as { type?: string }).type === 'heatmap') {
      throw new Error('Dignity invariant violated: heatmap layer is forbidden on the archive map.');
    }
  }
  if (isDensityKeyedColorRamp(pointPaint.circleColor)) {
    throw new Error('Dignity invariant violated: point color must not use a density-keyed ramp.');
  }
}
