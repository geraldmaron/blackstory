/**
 * Pure spatial Archive ranking, precision honesty (P-03), quiet-record camera guard (P-04),
 * and record-suggestion helpers.
 *
 * Kept DOM-free and MapLibre-free so every rule is unit-tested under `node:test`.
 */
import { milesLabel } from '../../components/night/night-math';
import {
  radiusMilesForPreset,
  type ExploreRadiusPresetId,
} from '../map-experience/explore-place-radius';
import { gradeDescription } from '../map-experience/evidence-grade';
import { kindFamilyFor } from '../map-experience/kind-encoding';
import type { CatalogRecordSuggestion } from '../map-experience/suggest-catalog-records';
import type { RecordsRow } from '../records/build-records-index';
import { eraLabel, milesBetween, SITED_RANK, type Light } from './lights';
import { spelled } from './place-suggest';

export type SpatialAnchorSource = 'device' | 'town' | 'place';

export type SpatialAnchor = {
  readonly center: readonly [lng: number, lat: number];
  /** Display title for the anchor ("Near you", "Durham, North Carolina", or geocoded label). */
  readonly label: string;
  readonly source: SpatialAnchorSource;
  /** Canonical town name when picked from the archive place index, e.g. "Durham, North Carolina". */
  readonly townName?: string;
  /** Device-reported 68%-confidence accuracy radius in meters, when `source === 'device'`. */
  readonly accuracyMeters?: number;
  /** Optional subtitle explaining what the list is ordered from. */
  readonly note?: string;
  /** Entity id whose page requested its surroundings, excluded from its own nearby list. */
  readonly fromId?: string;
};

export type SitedSpatialMatch = {
  readonly light: Light;
  readonly miles: number;
};

export type SpatialArchiveResult = {
  /** Sited records (site, campus, neighborhood) within the chosen radius, nearest first. */
  readonly sited: readonly SitedSpatialMatch[];
  /** Coarse records (city or county) in the same place: listed separately with no numeric mileage. */
  readonly also: readonly Light[];
  /** Place heading used for "Also on the record in [Place]". */
  readonly alsoPlaceLabel: string;
  /** Chosen finite radius in miles, or `null` when set to Any (`all`). */
  readonly radiusMiles: number | null;
  /** Closest sited records outside the finite radius when `sited` is empty. */
  readonly nearestOutside: readonly SitedSpatialMatch[];
};

/**
 * Precision honesty (P-03): only `site` (5), `campus` (4), and `neighborhood` (3) records carry
 * numeric distances. `city` (2), `county` (1), and `state` (0) records never display mileage.
 */
export function isSitedPrecision(rank: number): boolean {
  return rank >= SITED_RANK;
}

/** Only city (2) and county (1) records belong in "Also on the record in [Place]". */
export function isCityOrCountyPrecision(rank: number): boolean {
  return rank > 0 && rank < SITED_RANK;
}

/** Human distance badge for a sited record ("under 0.1 mi", "0.4 mi", "12 mi"). */
export function formatSpatialDistance(miles: number): string {
  return milesLabel(Math.max(0, miles));
}

/** Max distance from the anchor to infer a town name from the nearest sited record. */
const TOWN_INFERENCE_MAX_MILES = 30;
const NEAREST_OUTSIDE_LIMIT = 5;

/**
 * Ranks published records around a spatial anchor with strict P-03 precision honesty and no
 * arbitrary 8-row cap. All active Archive filters are honored by passing the filtered `lights`.
 */
export function rankSpatialLights(
  lights: readonly Light[],
  anchor: SpatialAnchor,
  radiusId: ExploreRadiusPresetId,
): SpatialArchiveResult {
  const radiusMiles = radiusMilesForPreset(radiusId);
  const candidates = anchor.fromId ? lights.filter((light) => light.id !== anchor.fromId) : lights;

  const allSited: SitedSpatialMatch[] = [];
  for (const light of candidates) {
    if (!isSitedPrecision(light.rank)) continue;
    allSited.push({ light, miles: milesBetween(anchor.center, light.c) });
  }
  allSited.sort((a, b) => a.miles - b.miles || a.light.name.localeCompare(b.light.name));

  const sited =
    radiusMiles === null ? allSited : allSited.filter((entry) => entry.miles <= radiusMiles);

  const nearestOutside =
    sited.length === 0 && radiusMiles !== null ? allSited.slice(0, NEAREST_OUTSIDE_LIMIT) : [];

  // Determine the town for coarse (city / county) records without inventing distances for them.
  const townLookupLimit =
    radiusMiles === null
      ? TOWN_INFERENCE_MAX_MILES
      : Math.min(radiusMiles, TOWN_INFERENCE_MAX_MILES);
  const nearestSited = allSited[0];
  let matchedTown = '';
  if (anchor.townName) {
    matchedTown = spelled(anchor.townName);
  } else if (nearestSited && nearestSited.miles <= townLookupLimit && nearestSited.light.place) {
    matchedTown = spelled(nearestSited.light.place);
  } else if (anchor.source === 'place' && anchor.label) {
    const candidatePlace = spelled(anchor.label);
    if (
      candidates.some(
        (light) => isCityOrCountyPrecision(light.rank) && spelled(light.place) === candidatePlace,
      )
    ) {
      matchedTown = candidatePlace;
    }
  }

  const also = matchedTown
    ? candidates
        .filter(
          (light) => isCityOrCountyPrecision(light.rank) && spelled(light.place) === matchedTown,
        )
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  const alsoPlaceLabel = matchedTown ? (matchedTown.split(',')[0] ?? matchedTown) : '';

  return {
    sited,
    also,
    alsoPlaceLabel,
    radiusMiles,
    nearestOutside,
  };
}

/** Street-level zoom cap matching NightHold (`ZOOM_BY_RANK`), never sharper than stored precision. */
export const SPATIAL_ZOOM_BY_RANK = [6.5, 9.6, 11.8, 14.2, 15.4, 16.0] as const;

export type QuietSafeFocusCamera = {
  readonly mode: 'jump' | 'ease' | 'fly';
  readonly center: [number, number];
  readonly zoom: number;
  readonly pitch: number;
  readonly bearing: number;
  readonly duration: number;
  readonly curve?: number;
  readonly orbit: boolean;
};

/**
 * Dignity camera policy (P-04) + precision zoom ceiling (P-03) for focusing a single record.
 *
 * Quiet / violence-adjacent records MUST NEVER receive dramatic 3D pitch (`pitch: 62`), bearing
 * swings (`+40`), aggressive `flyTo` dives, or post-arrival camera orbit (`orbit: true`).
 */
export function buildQuietSafeFocusCamera(
  light: Pick<Light, 'c' | 'rank' | 'quiet'>,
  options: { readonly currentBearing: number; readonly still: boolean },
): QuietSafeFocusCamera {
  const rank = Math.max(0, Math.min(SPATIAL_ZOOM_BY_RANK.length - 1, light.rank));
  const zoom = SPATIAL_ZOOM_BY_RANK[rank] ?? 11.8;
  const center: [number, number] = [light.c[0], light.c[1]];

  if (light.quiet) {
    return {
      mode: options.still ? 'jump' : 'ease',
      center,
      zoom,
      pitch: 0,
      bearing: 0,
      duration: options.still ? 0 : 900,
      orbit: false,
    };
  }

  return {
    mode: options.still ? 'jump' : 'fly',
    center,
    zoom,
    pitch: 62,
    bearing: options.still ? 0 : options.currentBearing + 40,
    duration: options.still ? 0 : 2800,
    curve: 1.3,
    orbit: !options.still,
  };
}

function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * In-memory record typeahead over the NightStage lights feed, matching `suggestCatalogRecords`
 * ranking (exact -> prefix -> substring) so `/archive`'s place field offers both places and records.
 */
export function suggestLightRecords(
  query: string,
  lights: readonly Light[],
  limit = 5,
): readonly CatalogRecordSuggestion[] {
  const q = normalizeText(query);
  if (q.length < 2) return [];

  const ranked: { suggestion: CatalogRecordSuggestion; tier: number; name: string }[] = [];
  for (const light of lights) {
    const [lng, lat] = light.c;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const name = normalizeText(light.name);
    let tier = 0;
    if (name === q) tier = 100;
    else if (name.startsWith(q)) tier = 90;
    else if (name.includes(q)) tier = 80;
    else continue;

    ranked.push({
      tier,
      name,
      suggestion: {
        entityId: light.id,
        displayName: light.name,
        kind: light.kind,
        lat,
        lng,
        ...(light.place ? { jurisdictionLabel: light.place } : {}),
      },
    });
  }

  ranked.sort(
    (a, b) =>
      b.tier - a.tier ||
      a.name.localeCompare(b.name) ||
      a.suggestion.entityId.localeCompare(b.suggestion.entityId),
  );
  return ranked.slice(0, limit).map((entry) => entry.suggestion);
}

/**
 * Builds an immediate `RecordsRow` shell from a `Light` while batch metadata (`/atlas/lights?ids=`)
 * hydrates full summaries and evidence grades.
 */
export function fallbackRecordRowFromLight(light: Light): RecordsRow {
  const era = light.first ? eraLabel(light) : 'Undated';
  return {
    id: light.id,
    href: light.href,
    name: light.name,
    place: light.place || 'Place not recorded',
    era,
    kindFamily: kindFamilyFor(light.kind),
    kind: light.kind,
    mapTone: undefined,
    grade: null,
    gradeDescription: gradeDescription(null),
    confidenceTier: 'unrated',
    mappable: true,
    summary: '',
    sourceCount: light.sources,
  };
}
