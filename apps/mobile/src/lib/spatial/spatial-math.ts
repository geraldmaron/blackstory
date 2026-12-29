/**
 * Pure offline spatial calculations for on-device "Near me" discovery.
 *
 * Precision honesty (docs/ui/PROTECTED-EXPERIENCES.md P-03):
 *  - Only records anchored to `exact`, `address`, `street`, `building`, `site`, or
 *    `institution` precision receive a numeric mileage calculation and appear in `nearbySited`.
 *  - Area records (`campus`, `neighborhood`, `block`, `broad_site`, `city`, `county`) never
 *    receive fabricated mileage. Matching records are partitioned into `alsoInCity` (same city
 *    match) and `nearbyArea` (broader vicinity/state), combined in `alsoInPlace`.
 *  - State/country records never receive mileage.
 *
 * Privacy: all calculations run strictly in memory against already-loaded
 * redacted map features. Coordinates never leave the device.
 */
import type { ExploreFeature } from '@/features/explore/explore-feature';
import { MAP_MAX_ZOOM, clampZoom } from '@/features/map/mapCamera';

/** Mean Earth radius in statute miles (WGS-84 volumetric mean). */
const EARTH_RADIUS_MILES = 3958.7613;
const DEG_TO_RAD = Math.PI / 180;

export type SpatialRadiusId = '1' | '5' | '25' | '50' | 'all';

export type SpatialRadiusOption = {
  readonly id: SpatialRadiusId;
  /** Numeric radius ceiling in miles, or `null` for unrestricted ("Any"). */
  readonly miles: number | null;
  readonly label: string;
  readonly accessibilityLabel: string;
};

export const SPATIAL_RADIUS_OPTIONS: readonly SpatialRadiusOption[] = [
  { id: '1', miles: 1, label: '1 mi', accessibilityLabel: 'Within 1 mile' },
  { id: '5', miles: 5, label: '5 mi', accessibilityLabel: 'Within 5 miles' },
  { id: '25', miles: 25, label: '25 mi', accessibilityLabel: 'Within 25 miles' },
  { id: '50', miles: 50, label: '50 mi', accessibilityLabel: 'Within 50 miles' },
  { id: 'all', miles: null, label: 'Any', accessibilityLabel: 'Any distance' },
] as const;

export const DEFAULT_SPATIAL_RADIUS: SpatialRadiusId = '25';

export type SpatialAnchor = {
  readonly lat: number;
  readonly lng: number;
  /** Short human-readable place label (e.g. "Durham, NC" or "Current location"). */
  readonly label: string;
  /** `device` comes from GPS/CoreLocation; `place` comes from typed CLGeocoder lookup. */
  readonly kind: 'device' | 'place';
  readonly city?: string;
  /** Two-letter USPS state postal code when known (e.g. "NC"). */
  readonly statePostalCode?: string;
  readonly stateName?: string;
};

/** Single unified set of precisions localized enough for honest numeric mileage. */
export const SITED_PRECISIONS: ReadonlySet<string> = new Set([
  'exact',
  'address',
  'street',
  'building',
  'site',
  'institution',
]);

/** Area-level precisions grouped without numeric mileage so centroids never imply exact distance. */
const PLACE_LEVEL_PRECISIONS: ReadonlySet<string> = new Set([
  'campus',
  'neighborhood',
  'block',
  'broad_site',
  'city',
  'county',
]);

/** True when a record's stored precision supports an honest numeric distance. */
export function isSitedPrecision(precision: string | undefined): boolean {
  if (!precision) return false;
  return SITED_PRECISIONS.has(precision.trim().toLowerCase());
}

/** True when a record is city- or county-level and belongs in "Also on the record in [Place]". */
export function isPlaceLevelPrecision(precision: string | undefined): boolean {
  if (!precision) return false;
  return PLACE_LEVEL_PRECISIONS.has(precision.trim().toLowerCase());
}

/**
 * Great-circle Haversine distance in statute miles between two WGS-84 points.
 * Returns `Infinity` if any coordinate is non-finite.
 */
export function distanceMiles(aLat: number, aLng: number, bLat: number, bLng: number): number {
  if (
    !Number.isFinite(aLat) ||
    !Number.isFinite(aLng) ||
    !Number.isFinite(bLat) ||
    !Number.isFinite(bLng)
  ) {
    return Infinity;
  }
  if (aLat === bLat && aLng === bLng) return 0;

  const dLat = (bLat - aLat) * DEG_TO_RAD;
  const dLng = (bLng - aLng) * DEG_TO_RAD;
  const lat1 = aLat * DEG_TO_RAD;
  const lat2 = bLat * DEG_TO_RAD;

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const h = sinHalfLat * sinHalfLat + Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng;
  const clampedH = Math.min(1, Math.max(0, h));
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(clampedH));
}

/** Human-readable mileage string for sited records only. */
export function formatDistanceMiles(miles: number): string {
  if (!Number.isFinite(miles) || miles < 0) return '';
  if (miles < 0.1) return '< 0.1 mi';
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles)} mi`;
}

/** Spoken VoiceOver distance phrase (e.g. "0.4 miles away"). */
export function formatDistanceAccessibility(miles: number): string {
  if (!Number.isFinite(miles) || miles < 0) return '';
  if (miles < 0.1) return 'Less than 0.1 miles away';
  if (miles < 10) {
    const fixed = miles.toFixed(1);
    return `${fixed} ${fixed === '1.0' ? 'mile' : 'miles'} away`;
  }
  const rounded = Math.round(miles);
  return `${rounded} miles away`;
}

/** Resolves a radius option id to its mile ceiling (`null` for `'all'`). */
export function radiusMilesFor(radiusId: SpatialRadiusId): number | null {
  const option = SPATIAL_RADIUS_OPTIONS.find((item) => item.id === radiusId);
  return option ? option.miles : 25;
}

/**
 * Appropriate MapLibre zoom for a spatial radius, strictly clamped to
 * `MAP_MAX_ZOOM` (12) so the precision ceiling is never exceeded.
 */
export function zoomForSpatialRadius(radiusId: SpatialRadiusId): number {
  switch (radiusId) {
    case '1':
      return clampZoom(MAP_MAX_ZOOM);
    case '5':
      return clampZoom(11);
    case '25':
      return clampZoom(9.5);
    case '50':
      return clampZoom(8.5);
    case 'all':
      return clampZoom(8);
  }
}

export type SitedSpatialMatch<T extends ExploreFeature = ExploreFeature> = {
  readonly feature: T;
  readonly distanceMiles: number;
  readonly distanceLabel: string;
};

export type SpatialPartition<T extends ExploreFeature = ExploreFeature> = {
  /** Sited records sorted ascending by distance within the selected radius. */
  readonly nearbySited: readonly SitedSpatialMatch<T>[];
  /** Area records matching the anchor's city jurisdiction (no numeric mileage). */
  readonly alsoInCity: readonly T[];
  /** Area records near the anchor or in the same state under broad scope (no numeric mileage). */
  readonly nearbyArea: readonly T[];
  /**
   * All matched area records (`alsoInCity` followed by `nearbyArea`). Carries NO mileage so
   * coarse records never display a fabricated distance.
   */
  readonly alsoInPlace: readonly T[];
};

/**
 * Generous vicinity floor (in miles) for matching city/county centroids to an
 * anchor, since a county centroid may sit 15 to 25 miles from a point inside it.
 */
const PLACE_VICINITY_MIN_MILES = 30;
const PLACE_VICINITY_ALL_MILES = 50;

function normalizePlaceToken(value: string | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

function matchesAnchorState(feature: ExploreFeature, anchor: SpatialAnchor): boolean {
  const anchorPostal = anchor.statePostalCode?.trim().toUpperCase();
  const featurePostal = feature.properties.statePostalCode?.trim().toUpperCase();
  if (anchorPostal && featurePostal) {
    return anchorPostal === featurePostal;
  }
  const anchorState = normalizePlaceToken(anchor.stateName);
  const featureState = normalizePlaceToken(feature.properties.stateName);
  if (anchorState && featureState) {
    return anchorState === featureState;
  }
  return false;
}

function matchesAnchorCityName(feature: ExploreFeature, anchor: SpatialAnchor): boolean {
  const city = normalizePlaceToken(anchor.city);
  if (city.length < 3) return false;
  const label = feature.label.toLowerCase();
  const story = (feature.properties.oneLineStory ?? '').toLowerCase();
  return label.includes(city) || story.includes(city);
}

/**
 * Short display name for the "Also on the record in [Place]" heading.
 * Falls back cleanly when reverse-geocoding returned only "Current location".
 */
export function placeHeadingName(anchor: SpatialAnchor): string {
  if (anchor.city && anchor.statePostalCode) {
    return `${anchor.city}, ${anchor.statePostalCode}`;
  }
  const trimmed = anchor.label.trim();
  if (trimmed && trimmed.toLowerCase() !== 'current location') {
    return trimmed;
  }
  if (anchor.stateName) return anchor.stateName;
  return 'this area';
}

/**
 * Partitions an already-filtered feature list against an in-memory spatial
 * anchor and radius, enforcing P-03 precision honesty.
 */
export function partitionFeaturesByAnchor<T extends ExploreFeature>(
  features: readonly T[],
  anchor: SpatialAnchor,
  radiusId: SpatialRadiusId = DEFAULT_SPATIAL_RADIUS,
): SpatialPartition<T> {
  const maxMiles = radiusMilesFor(radiusId);
  const placeVicinityMiles =
    maxMiles === null ? PLACE_VICINITY_ALL_MILES : Math.max(maxMiles, PLACE_VICINITY_MIN_MILES);

  const nearbySited: SitedSpatialMatch<T>[] = [];
  const alsoInCity: T[] = [];
  const nearbyArea: T[] = [];

  for (const feature of features) {
    const [lng, lat] = feature.coordinates;
    const dist = distanceMiles(anchor.lat, anchor.lng, lat, lng);
    if (!Number.isFinite(dist)) continue;

    if (isSitedPrecision(feature.properties.precision)) {
      if (maxMiles === null || dist <= maxMiles) {
        nearbySited.push({
          feature,
          distanceMiles: dist,
          distanceLabel: formatDistanceMiles(dist),
        });
      }
      continue;
    }

    if (isPlaceLevelPrecision(feature.properties.precision)) {
      const withinVicinity = dist <= placeVicinityMiles;
      const sameState = matchesAnchorState(feature, anchor);
      const cityNamedInSameState = sameState && matchesAnchorCityName(feature, anchor);
      const inBroadStateScope = maxMiles === null && sameState;

      if (cityNamedInSameState) {
        alsoInCity.push(feature);
      } else if (withinVicinity || inBroadStateScope) {
        nearbyArea.push(feature);
      }
    }
  }

  nearbySited.sort(
    (a, b) =>
      a.distanceMiles - b.distanceMiles ||
      a.feature.label.localeCompare(b.feature.label) ||
      a.feature.entityId.localeCompare(b.feature.entityId),
  );

  const sortByLabel = (a: T, b: T) =>
    a.label.localeCompare(b.label) || a.entityId.localeCompare(b.entityId);
  alsoInCity.sort(sortByLabel);
  nearbyArea.sort(sortByLabel);
  const alsoInPlace = [...alsoInCity, ...nearbyArea];

  return { nearbySited, alsoInCity, nearbyArea, alsoInPlace };
}
