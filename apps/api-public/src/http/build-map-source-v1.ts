/**
 * Builds the release-coupled `MapSourceV1` FeatureCollection served by `GET /v1/map`.
 *
 * Mirrors web Explore's `buildExploreMapSource` posture: every coordinate that reaches the
 * wire shape is transitively the return value of `redactLocationForPublic` via domain
 * `buildMapSource`. This module never invents sharper precision than the public projection
 * already carries on `EntityV1.geoAnchor`.
 */
import { buildMapSource, type MapSourceEntityInput } from '@repo/domain';
import { redactLocationForPublic } from '@repo/security/redaction';
import {
  mapSourceV1Schema,
  type MapFeatureV1,
  type MapSourceV1,
  type GeoPrecisionTierV1,
} from '@repo/public-contracts/v1/map';
import { recordConfidenceTier } from '@repo/public-contracts/evidence';
import type { EntityV1 } from '@repo/public-contracts/v1/entity';

/** Mirrors web/mobile `MAP_KIND_ENCODING` shades/glyphs (flat copper family — no heatmap). */
const KIND_ENCODING: Readonly<Record<string, { shade: string; glyph: string }>> = {
  person: { shade: '#B86B2A', glyph: 'circle' },
  place: { shade: '#E09A55', glyph: 'circle' },
  school: { shade: '#7A8B52', glyph: 'square' },
  organization: { shade: '#9A5828', glyph: 'ring' },
  institution: { shade: '#8B7355', glyph: 'ring' },
  event: { shade: '#8E4F2A', glyph: 'diamond' },
  law: { shade: '#356494', glyph: 'square' },
  case: { shade: '#7BA8D4', glyph: 'diamond' },
  publication: { shade: '#5C6B4E', glyph: 'square' },
  artifact: { shade: '#A68968', glyph: 'circle' },
  movement: { shade: '#C4683A', glyph: 'diamond' },
  invention: { shade: '#6BA894', glyph: 'diamond' },
  other: { shade: '#6D675F', glyph: 'circle' },
};

const DEFAULT_ENCODING = { shade: '#B86B2A', glyph: 'circle' } as const;

export type MapToneV1 = 'massacre' | 'plantation' | 'epicenter' | 'sensitive';

/**
 * Semantic tone shade overrides (preserving micro-kind glyph).
 * Muted charcoal/stone inks satisfy P-04 / brand.md map dignity: no alarm hues for
 * violence-adjacent records.
 */
const MAP_TONE_SHADE: Readonly<Record<MapToneV1, string>> = {
  massacre: '#5A5550',
  plantation: '#2C2824',
  sensitive: '#6D675F',
  epicenter: '#C9A227',
};

const NON_SENSITIVE_CLASSES = new Set(['none', 'standard', 'public']);

const HARM_NOTABILITY_CRITERIA = new Set(['documented_racial_terror', 'documented_racial_killing']);

/**
 * Matches harm-adjacent topic tags/ids without false positives on `nonviolence`, `lynchburg`, or
 * `patriot`.
 */
const HARM_TOPIC_RE =
  /\b(?:lynch(?:ed|ing|ings)|bombings?|assassinations?|(?:racial|police|mob)[\s_-]+violence|(?:racial[\s_-]+)?terror(?:ism)?|(?:race[\s_-]+)?riots?|sundown(?:[\s_-]+towns?)?)\b|^violence$/i;

/** Careful title cues for harm-adjacent records whose tags omit those terms (never summary prose). */
const HARM_NAME_RE =
  /\b(?:lynch(?:ed|ing|ings)|bombings?|assassinations?|race[\s_-]+riots?|(?:racial|police|mob)[\s_-]+violence|racial[\s_-]+terror|sundown[\s_-]+towns?)\b/i;

const PERSON_LIVING_STATUSES = new Set(['living', 'deceased', 'presumed_deceased', 'unknown']);

/** Maps public-projection precision vocabulary onto MapSourceV1 geoPrecisionTier. */
export function geoPrecisionTierForPublicPrecision(precision: string): GeoPrecisionTierV1 {
  switch (precision) {
    case 'institution':
      return 'exact';
    case 'campus':
      return 'block';
    case 'neighborhood':
      return 'neighborhood';
    case 'city':
      return 'city';
    default:
      return 'unknown';
  }
}

/**
 * Re-exported so `/v1/map` grades a record exactly as the site and the phone do. A local copy is
 * what let the wire drift from the surfaces that read it.
 */
export { recordConfidenceTier } from '@repo/public-contracts/evidence';

/**
 * Returns the authoritative sensitivity class when the record carries a real classification.
 * Sentinel values like `none`, `standard`, or `public` normalize to `undefined` so ordinary
 * records do not trip quiet/sensitive UI gates downstream.
 */
export function resolveSensitivityClassForMap(entity: EntityV1): string | undefined {
  const raw = (entity.sensitivityClass ?? entity.sensitivity?.class)?.trim();
  if (!raw) return undefined;
  if (NON_SENSITIVE_CLASSES.has(raw.toLowerCase())) return undefined;
  return raw;
}

/**
 * Derives authoritative P-04 `mapTone` on the wire so mobile and web clients share one server
 * decision rather than each re-guessing from sparse properties.
 *
 * Precedence:
 *   1. `massacre` (topics/ids or title cues — matches web/mobile `kind-encoding.ts`)
 *   2. `plantation` (topics/ids or title cues — matches web/mobile `kind-encoding.ts`)
 *   3. `sensitive` (explicit sensitivity class, racial-terror/killing notability basis, or
 *      harm-adjacent topic/title terms such as lynching, bombing, assassination, racial violence)
 *   4. `epicenter` (Black Wall Street / Greenwood District / Bronzeville — matches web/mobile)
 *
 * Never scans `summary` prose: contextual references (for example, an activist who wrote against
 * lynching or a school built on a former plantation) must not misclassify unrelated records.
 */
export function resolveMapToneV1(
  entity: Pick<
    EntityV1,
    | 'displayName'
    | 'topicTags'
    | 'topicIds'
    | 'sensitivityClass'
    | 'sensitivity'
    | 'notabilityBasis'
  >,
  sensitivityClass: string | undefined = resolveSensitivityClassForMap(entity as EntityV1),
): MapToneV1 | undefined {
  const topics = [...entity.topicTags, ...(entity.topicIds ?? [])].map((tag) => tag.toLowerCase());
  const topicBlob = topics.join(' | ');
  const name = entity.displayName.trim();

  if (
    topics.some(
      (tag) => tag.includes('massacre') || tag.includes('pogrom') || tag.includes('atrocity'),
    ) ||
    topicBlob.includes('race massacre') ||
    /\b(massacre|pogrom|atrocity)\b/i.test(name)
  ) {
    return 'massacre';
  }

  if (topics.some((tag) => tag.includes('plantation')) || /\bplantation\b/i.test(name)) {
    return 'plantation';
  }

  if (
    sensitivityClass !== undefined ||
    (entity.notabilityBasis ?? []).some((entry) => HARM_NOTABILITY_CRITERIA.has(entry.criterion)) ||
    topics.some((tag) => HARM_TOPIC_RE.test(tag)) ||
    HARM_NAME_RE.test(name)
  ) {
    return 'sensitive';
  }

  if (
    topics.some(
      (tag) =>
        tag.includes('epicenter') ||
        tag.includes('black-wall-street') ||
        tag.includes('black wall street') ||
        tag.includes('bronzeville') ||
        tag.includes('greenwood-district'),
    ) ||
    /\bblack\s+wall\s+street\b/i.test(name) ||
    /\bgreenwood\s+district\b/i.test(name) ||
    /\bbronzeville\b/i.test(name)
  ) {
    return 'epicenter';
  }

  return undefined;
}

function encodingFor(kind: string, mapTone?: MapToneV1): { shade: string; glyph: string } {
  const base = KIND_ENCODING[kind] ?? DEFAULT_ENCODING;
  if (!mapTone) return base;
  return { shade: MAP_TONE_SHADE[mapTone], glyph: base.glyph };
}

/**
 * Resolves `livingStatus` for `redactLocationForPublic`.
 *
 * Strictly preserves living-person privacy: living persons and persons with unknown/unrecognized
 * status fail safe to `living` / `unknown` (both capped at `city` precision on the biographical
 * axis). Verified `deceased` / `presumed_deceased` persons pass their status through so published
 * commemorative pins are not erroneously re-coarsened to `city` (matching web Explore's
 * `buildExploreMapSource`).
 */
function resolveLivingStatusForMap(entity: EntityV1): string {
  if (entity.kind !== 'person') return 'unknown';
  const normalized = entity.status?.trim().toLowerCase();
  if (normalized && PERSON_LIVING_STATUSES.has(normalized)) {
    return normalized;
  }
  return 'unknown';
}

function toMapSourceInput(
  entity: EntityV1,
  sensitivityClass: string | undefined,
): MapSourceEntityInput | undefined {
  const anchor = entity.geoAnchor;
  if (!anchor) return undefined;
  return {
    entityId: entity.id,
    kind: entity.kind,
    displayName: entity.displayName,
    livingStatus: resolveLivingStatusForMap(entity),
    ...(entity.jurisdictionLabel.trim().length > 0
      ? { jurisdictionLabel: entity.jurisdictionLabel.trim() }
      : {}),
    location: {
      precision: entity.locationPrecision,
      lat: anchor.lat,
      lng: anchor.lng,
      geohash: anchor.geohash,
      matchMethod: anchor.matchMethod,
      ...(entity.locationLabel.trim().length > 0 ? { label: entity.locationLabel.trim() } : {}),
      ...(sensitivityClass !== undefined ? { sensitivityClass } : {}),
    },
  };
}

/**
 * Pure builder: EntityV1[] (already public-projection DTOs) → validated MapSourceV1.
 * Entities without a geoAnchor are skipped (same as web Explore).
 */
export function buildMapSourceV1(
  releaseId: string,
  entities: readonly EntityV1[],
  options: { readonly generatedAt?: string } = {},
): MapSourceV1 {
  const entityById = new Map(entities.map((entity) => [entity.id, entity] as const));
  const sensitivityById = new Map<string, string | undefined>();
  const mapInputs: MapSourceEntityInput[] = [];
  for (const entity of entities) {
    const sensitivityClass = resolveSensitivityClassForMap(entity);
    sensitivityById.set(entity.id, sensitivityClass);
    const input = toMapSourceInput(entity, sensitivityClass);
    if (input) mapInputs.push(input);
  }

  const built = buildMapSource({
    releaseId,
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    entities: mapInputs,
    redactLocation: redactLocationForPublic,
  });

  const features: MapFeatureV1[] = [];
  for (const feature of built.featureCollection.features) {
    const entity = entityById.get(feature.properties.entityId);
    if (!entity) continue;
    const sensitivityClass = sensitivityById.get(entity.id);
    const mapTone = resolveMapToneV1(entity, sensitivityClass);
    const encoding = encodingFor(feature.properties.kind, mapTone);
    const geoPrecisionTier = geoPrecisionTierForPublicPrecision(feature.properties.precision);
    features.push({
      type: 'Feature',
      id: feature.id,
      geometry: {
        type: 'Point',
        coordinates: [feature.geometry.coordinates[0], feature.geometry.coordinates[1]],
      },
      properties: {
        entityId: entity.id,
        href: `/entity/${entity.id}`,
        kind: feature.properties.kind,
        displayName: feature.properties.displayName,
        oneLineStory: entity.summary.slice(0, 500),
        precision: feature.properties.precision,
        geoPrecisionTier,
        eraBuckets: [...(entity.eraBuckets ?? [])],
        ...(entity.status !== undefined ? { status: entity.status } : {}),
        notabilityLabels: [...(entity.notabilityLabels ?? [])],
        evidenceCount: entity.claims.length,
        confidenceTier: recordConfidenceTier(entity.claims),
        topicTags: [...entity.topicTags],
        ...(entity.topicIds !== undefined ? { topicIds: [...entity.topicIds] } : {}),
        ...(mapTone !== undefined ? { mapTone } : {}),
        ...(sensitivityClass !== undefined ? { sensitivityClass } : {}),
        shade: encoding.shade,
        glyph: encoding.glyph,
        ...(feature.properties.stateFips ? { stateFips: feature.properties.stateFips } : {}),
        ...(feature.properties.statePostalCode
          ? { statePostalCode: feature.properties.statePostalCode }
          : {}),
        ...(feature.properties.stateName ? { stateName: feature.properties.stateName } : {}),
        // Carried through from the entity, not re-derived: `readEntities` already folded the
        // release's stories once. Absent when no story cites the record, which is most of them.
        ...(entity.citingStories && entity.citingStories.length > 0
          ? { citingStories: entity.citingStories }
          : {}),
      },
    });
  }

  return mapSourceV1Schema.parse({ releaseId, features });
}
