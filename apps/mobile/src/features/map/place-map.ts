/**
 * Place grouping and precision-honest mark projection for the mobile map
 * (`docs/ui/patterns-place-map.md`, `docs/ui/DESIGN.md` §7.1).
 *
 * Mirrors `@repo/domain/map/place-groups`, `apps/web/src/lib/map-experience/place-map.ts`,
 * `apps/web/src/lib/map-experience/state-labels.ts`, and
 * `apps/web/src/lib/map-experience/geo-precision.ts` without pulling the 1.7 MB
 * `us-states-20m.json` polygon table from `@repo/domain/map/geography` into the
 * mobile Hermes bundle.
 *
 * Rules shared with web:
 *  - Records are grouped by real place (state at z0..z5, fixed 0.02 deg locality
 *    squares at z6..z10, individual marks on their own), never by MapLibre pixel
 *    clustering bubbles.
 *  - Precision decides the mark shape, never kind:
 *      site (address/site/institution) -> `dot` (solid copper disc + plate keyline)
 *      area (campus/neighborhood/city) -> `ring` (open copper ring)
 *      county / state / country        -> `none` (counted in place tokens only; no dot)
 *  - Every record with a mark (`dot` or `ring`) stays visible across all zooms with
 *    a smooth country-to-street size ramp ("One presentation on every surface").
 *  - Coincident sites spread deterministically on a Fermat spiral with leader lines
 *    back to the shared true point; all other records keep their redacted coordinates
 *    byte-for-byte.
 */
import type { MapFeatureCollection, MapPointFeature } from './demoMapSource';
import { MAP_MAX_ZOOM } from './mapCamera';

export type PlaceLevel = 'state' | 'square';
export type PrecisionBand = 'site' | 'area' | 'county' | 'state';
export type RecordMark = 'dot' | 'ring' | 'none';

/**
 * Integer zoom thresholds matching `@repo/domain/map/place-groups`:
 * state tokens hold z0..z6; locality square tokens hold z6..z11; individual
 * marks stand on their own across every zoom (and clear of tokens from z11).
 */
export const PLACE_LEVEL_MIN_ZOOM = {
  state: 0,
  county: 6,
  city: 8,
  square: 11,
  site: 14,
} as const;

export const PLACE_NEVER_ZOOM = 99;
export const SQUARE_STEP_DEG = 0.02;
export const SITE_SPREAD_STEP_DEG = (14 * 360) / (256 * 2 ** PLACE_LEVEL_MIN_ZOOM.site);
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const STATE_FRAME_ALLOWANCE_DEG = 0.4;

const PRECISION_BANDS: Readonly<Record<string, PrecisionBand>> = {
  address: 'site',
  site: 'site',
  institution: 'site',
  campus: 'area',
  neighborhood: 'area',
  city: 'area',
  county: 'county',
  state: 'state',
  country: 'state',
};

const MARK_BY_BAND: Readonly<Record<PrecisionBand, RecordMark>> = {
  site: 'dot',
  area: 'ring',
  county: 'none',
  state: 'none',
};

/** Unclassified precisions fail soft to `area` (ring), never sharpened to a site dot. */
export function precisionBandFor(precision: string): PrecisionBand {
  return PRECISION_BANDS[precision] ?? 'area';
}

export function recordMarkFor(precision: string): RecordMark {
  return MARK_BY_BAND[precisionBandFor(precision)];
}

export function precisionsWithMark(mark: RecordMark): string[] {
  return Object.entries(PRECISION_BANDS)
    .filter(([, band]) => MARK_BY_BAND[band] === mark)
    .map(([precision]) => precision);
}

/**
 * Locator zoom matched to stored public precision (mirroring web's
 * `zoomForLocationPrecision`, clamped to mobile's `MAP_MAX_ZOOM`).
 */
export function zoomForLocationPrecision(precision: string): number {
  const mark = recordMarkFor(precision);
  if (mark === 'dot') return Math.min(MAP_MAX_ZOOM, 12);
  if (precision === 'campus' || precision === 'neighborhood') return Math.min(MAP_MAX_ZOOM, 12);
  if (precision === 'county') return 8;
  if (precision === 'state' || precision === 'country') return 6;
  return 10;
}

export function abbreviatePlaceCount(count: number): string {
  return count >= 1000 ? `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(count);
}

/** Count step matching web `placeTier` (0: <10, 1: 10..99, 2: >=100). */
export function placeTier(count: number): 0 | 1 | 2 {
  return count >= 100 ? 2 : count >= 10 ? 1 : 0;
}

type StateAnchorEntry = {
  readonly name: string;
  readonly anchor: readonly [lng: number, lat: number];
};

/**
 * 50 states + D.C. canonical label anchors: bbox centroids from `@repo/domain/map/geography`
 * with the 5 documented overrides (`AK`, `HI`, `FL`, `MI`, `MD`) from `apps/web`'s
 * `state-labels.ts` so state tokens never land in open water or a neighboring state.
 */
export const STATE_ANCHORS: Readonly<Record<string, StateAnchorEntry>> = {
  AL: { name: 'Alabama', anchor: [-86.7, 32.55] },
  AK: { name: 'Alaska', anchor: [-152.0, 64.0] },
  AZ: { name: 'Arizona', anchor: [-111.95, 34.15] },
  AR: { name: 'Arkansas', anchor: [-92.15, 34.75] },
  CA: { name: 'California', anchor: [-119.3, 37.25] },
  CO: { name: 'Colorado', anchor: [-105.55, 39.0] },
  CT: { name: 'Connecticut', anchor: [-72.775, 41.5] },
  DE: { name: 'Delaware', anchor: [-75.4, 39.125] },
  DC: { name: 'District of Columbia', anchor: [-77.01, 38.895] },
  FL: { name: 'Florida', anchor: [-81.5, 28.5] },
  GA: { name: 'Georgia', anchor: [-83.25, 32.675] },
  HI: { name: 'Hawaii', anchor: [-157.86, 21.31] },
  ID: { name: 'Idaho', anchor: [-114.15, 45.495] },
  IL: { name: 'Illinois', anchor: [-89.275, 39.74] },
  IN: { name: 'Indiana', anchor: [-86.44, 39.765] },
  IA: { name: 'Iowa', anchor: [-93.39, 41.935] },
  KS: { name: 'Kansas', anchor: [-98.35, 38.495] },
  KY: { name: 'Kentucky', anchor: [-85.78, 37.825] },
  LA: { name: 'Louisiana', anchor: [-91.4, 30.96] },
  ME: { name: 'Maine', anchor: [-69.0, 45.205] },
  MD: { name: 'Maryland', anchor: [-76.8, 39.2] },
  MA: { name: 'Massachusetts', anchor: [-71.685, 42.065] },
  MI: { name: 'Michigan', anchor: [-84.5, 43.3] },
  MN: { name: 'Minnesota', anchor: [-93.365, 46.44] },
  MS: { name: 'Mississippi', anchor: [-89.88, 32.585] },
  MO: { name: 'Missouri', anchor: [-92.435, 38.3] },
  MT: { name: 'Montana', anchor: [-110.045, 46.68] },
  NE: { name: 'Nebraska', anchor: [-99.68, 41.5] },
  NV: { name: 'Nevada', anchor: [-117.02, 38.5] },
  NH: { name: 'New Hampshire', anchor: [-71.585, 44.005] },
  NJ: { name: 'New Jersey', anchor: [-74.73, 40.145] },
  NM: { name: 'New Mexico', anchor: [-106.025, 34.165] },
  NY: { name: 'New York', anchor: [-75.805, 42.76] },
  NC: { name: 'North Carolina', anchor: [-79.89, 35.215] },
  ND: { name: 'North Dakota', anchor: [-100.3, 47.47] },
  OH: { name: 'Ohio', anchor: [-82.67, 40.19] },
  OK: { name: 'Oklahoma', anchor: [-98.715, 35.31] },
  OR: { name: 'Oregon', anchor: [-120.515, 44.14] },
  PA: { name: 'Pennsylvania', anchor: [-77.605, 40.995] },
  RI: { name: 'Rhode Island', anchor: [-71.49, 41.585] },
  SC: { name: 'South Carolina', anchor: [-80.92, 33.625] },
  SD: { name: 'South Dakota', anchor: [-100.25, 44.215] },
  TN: { name: 'Tennessee', anchor: [-85.98, 35.83] },
  TX: { name: 'Texas', anchor: [-100.08, 31.17] },
  UT: { name: 'Utah', anchor: [-111.545, 39.495] },
  VT: { name: 'Vermont', anchor: [-72.45, 43.875] },
  VA: { name: 'Virginia', anchor: [-79.46, 38.005] },
  WA: { name: 'Washington', anchor: [-120.855, 47.27] },
  WV: { name: 'West Virginia', anchor: [-80.185, 38.92] },
  WI: { name: 'Wisconsin', anchor: [-89.845, 44.785] },
  WY: { name: 'Wyoming', anchor: [-107.555, 43.0] },
};

const STATE_POSTAL_BY_NAME: ReadonlyMap<string, string> = new Map(
  Object.entries(STATE_ANCHORS).map(([postal, entry]) => [entry.name.toLowerCase(), postal]),
);

function resolveStatePostal(feature: MapPointFeature): string | undefined {
  const rawPostal = feature.properties.statePostalCode?.trim().toUpperCase();
  if (rawPostal && STATE_ANCHORS[rawPostal]) return rawPostal;
  const rawName = feature.properties.stateName?.trim().toLowerCase();
  if (rawName) return STATE_POSTAL_BY_NAME.get(rawName);
  return undefined;
}

function squareKey(lng: number, lat: number): string {
  const column = Math.floor((lng + 180) / SQUARE_STEP_DEG);
  const row = Math.floor((lat + 90) / SQUARE_STEP_DEG);
  return `square-${column}-${row}`;
}

function squareCenter(key: string): readonly [number, number] {
  const [, column, row] = key.split('-').map(Number) as [number, number, number];
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return [round((column + 0.5) * SQUARE_STEP_DEG - 180), round((row + 0.5) * SQUARE_STEP_DEG - 90)];
}

export type PlaceTokenFeatureProperties = {
  readonly placeKey: string;
  readonly level: PlaceLevel;
  readonly mapName: string;
  readonly postal: string;
  readonly tier: 0 | 1 | 2;
  readonly point_count: number;
  readonly point_count_abbreviated: string;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly openZoom: number;
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
};

export type PlaceTokenFeature = {
  readonly type: 'Feature';
  readonly id: string;
  readonly geometry: {
    readonly type: 'Point';
    readonly coordinates: readonly [number, number];
  };
  readonly properties: PlaceTokenFeatureProperties;
};

export type PlaceRecordFeature = {
  readonly type: 'Feature';
  readonly id: string;
  readonly geometry: {
    readonly type: 'Point';
    readonly coordinates: readonly [number, number];
  };
  readonly properties: MapPointFeature['properties'] & {
    readonly recordMark: Exclude<RecordMark, 'none'>;
    readonly minZoom: number;
    readonly maxZoom: number;
  };
};

export type PlaceLeaderFeature = {
  readonly type: 'Feature';
  readonly geometry: {
    readonly type: 'LineString';
    readonly coordinates: readonly [readonly [number, number], readonly [number, number]];
  };
  readonly properties: { readonly entityId: string };
};

export type PlaceMapData = {
  readonly collection: {
    readonly type: 'FeatureCollection';
    readonly features: readonly (PlaceTokenFeature | PlaceRecordFeature)[];
  };
  readonly leaders: {
    readonly type: 'FeatureCollection';
    readonly features: readonly PlaceLeaderFeature[];
  };
};

function spreadCoincidentSites(features: readonly MapPointFeature[]): {
  readonly drawnById: ReadonlyMap<string, readonly [number, number]>;
  readonly leaders: readonly PlaceLeaderFeature[];
} {
  const byCoord = new Map<string, MapPointFeature[]>();
  for (const feature of features) {
    if (recordMarkFor(feature.properties.precision) !== 'dot') continue;
    const [lng, lat] = feature.geometry.coordinates;
    const key = `${lng.toFixed(5)},${lat.toFixed(5)}`;
    const group = byCoord.get(key);
    if (group) group.push(feature);
    else byCoord.set(key, [feature]);
  }

  const drawnById = new Map<string, readonly [number, number]>();
  const leaders: PlaceLeaderFeature[] = [];

  for (const group of byCoord.values()) {
    if (group.length <= 1) continue;
    const ordered = [...group].sort((a, b) =>
      a.properties.entityId < b.properties.entityId
        ? -1
        : a.properties.entityId > b.properties.entityId
          ? 1
          : 0,
    );
    ordered.forEach((feature, index) => {
      const [lng, lat] = feature.geometry.coordinates;
      const radius = SITE_SPREAD_STEP_DEG * Math.sqrt(index + 1);
      const angle = index * GOLDEN_ANGLE;
      const latScale = Math.cos((lat * Math.PI) / 180);
      const drawn: readonly [number, number] = [
        lng + radius * Math.cos(angle),
        lat + radius * Math.sin(angle) * latScale,
      ];
      drawnById.set(feature.properties.entityId, drawn);
      leaders.push({
        type: 'Feature',
        properties: { entityId: feature.properties.entityId },
        geometry: {
          type: 'LineString',
          coordinates: [[lng, lat], drawn],
        },
      });
    });
  }

  return { drawnById, leaders };
}

/**
 * Builds the Place Map GeoJSON collection (place tokens + precision-honest record
 * marks) and spread-site leader lines for MapScreen.
 */
export function buildPlaceMapData(
  source: MapFeatureCollection,
  options: { readonly grouped: boolean },
): PlaceMapData {
  const outFeatures: (PlaceTokenFeature | PlaceRecordFeature)[] = [];
  const { drawnById, leaders } = options.grouped
    ? spreadCoincidentSites(source.features)
    : { drawnById: new Map<string, readonly [number, number]>(), leaders: [] };

  if (options.grouped) {
    const byState = new Map<string, MapPointFeature[]>();
    const bySquare = new Map<string, MapPointFeature[]>();

    for (const feature of source.features) {
      const postal = resolveStatePostal(feature);
      if (postal) {
        const list = byState.get(postal);
        if (list) list.push(feature);
        else byState.set(postal, [feature]);
      }

      const [lng, lat] = feature.geometry.coordinates;
      const sq = squareKey(lng, lat);
      const sqList = bySquare.get(sq);
      if (sqList) sqList.push(feature);
      else bySquare.set(sq, [feature]);
    }

    // State tokens: national & regional frame (z0..z6).
    for (const [postal, members] of byState) {
      const entry = STATE_ANCHORS[postal];
      if (!entry) continue;
      let west = Infinity;
      let south = Infinity;
      let east = -Infinity;
      let north = -Infinity;
      for (const m of members) {
        const [lng, lat] = m.geometry.coordinates;
        if (lng < west) west = lng;
        if (lng > east) east = lng;
        if (lat < south) south = lat;
        if (lat > north) north = lat;
      }
      const count = members.length;
      outFeatures.push({
        type: 'Feature',
        id: `state:state-${postal.toLowerCase()}`,
        geometry: { type: 'Point', coordinates: entry.anchor },
        properties: {
          placeKey: `state-${postal.toLowerCase()}`,
          level: 'state',
          mapName: entry.name,
          postal,
          tier: placeTier(count),
          point_count: count,
          point_count_abbreviated: abbreviatePlaceCount(count),
          minZoom: PLACE_LEVEL_MIN_ZOOM.state,
          maxZoom: PLACE_LEVEL_MIN_ZOOM.county,
          openZoom: PLACE_LEVEL_MIN_ZOOM.county,
          west: west - STATE_FRAME_ALLOWANCE_DEG,
          south: south - STATE_FRAME_ALLOWANCE_DEG,
          east: east + STATE_FRAME_ALLOWANCE_DEG,
          north: north + STATE_FRAME_ALLOWANCE_DEG,
        },
      });
    }

    // Locality grid-square tokens: state & metro frame (z6..z11) for multi-record squares.
    for (const [key, members] of bySquare) {
      const hiddenCount = members.filter(
        (m) => recordMarkFor(m.properties.precision) === 'none',
      ).length;
      if (members.length < 2 && hiddenCount === 0) continue;
      let west = Infinity;
      let south = Infinity;
      let east = -Infinity;
      let north = -Infinity;
      for (const m of members) {
        const [lng, lat] = m.geometry.coordinates;
        if (lng < west) west = lng;
        if (lng > east) east = lng;
        if (lat < south) south = lat;
        if (lat > north) north = lat;
      }
      const count = members.length;
      outFeatures.push({
        type: 'Feature',
        id: `square:${key}`,
        geometry: { type: 'Point', coordinates: squareCenter(key) },
        properties: {
          placeKey: key,
          level: 'square',
          mapName: '',
          postal: '',
          tier: placeTier(count),
          point_count: count,
          point_count_abbreviated: abbreviatePlaceCount(count),
          minZoom: PLACE_LEVEL_MIN_ZOOM.county,
          maxZoom: PLACE_LEVEL_MIN_ZOOM.square,
          openZoom: PLACE_LEVEL_MIN_ZOOM.square,
          west,
          south,
          east,
          north,
        },
      });
    }
  }

  // Precision-honest record marks: site (`dot`) and area (`ring`), never county/state (`none`).
  for (const feature of source.features) {
    const mark = recordMarkFor(feature.properties.precision);
    if (mark === 'none') continue;
    const drawn = drawnById.get(feature.properties.entityId);
    outFeatures.push({
      type: 'Feature',
      id: feature.id,
      geometry: {
        type: 'Point',
        coordinates: drawn ?? feature.geometry.coordinates,
      },
      properties: {
        ...feature.properties,
        recordMark: mark,
        minZoom: 0,
        maxZoom: PLACE_NEVER_ZOOM,
      },
    });
  }

  return {
    collection: { type: 'FeatureCollection', features: outFeatures },
    leaders: { type: 'FeatureCollection', features: leaders },
  };
}
