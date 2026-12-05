/**
 * `/records` — the archive read as a list, not a map.
 *
 * This module is the whole surface's logic: filtering, faceting, paging and href construction.
 * It is pure and synchronous so the page can be a plain server component and every test runs
 * without a database.
 *
 * WHY IT DOES NOT BUILD ON `ExploreMapFeature`. The obvious shortcut is to reuse Explore's
 * feature collection, which already carries kind family, era buckets, place and confidence. It is
 * the wrong source: `buildExploreMapSource` only emits a feature for an entity it can resolve a
 * public geo anchor for, so an index built from it would silently omit every record without
 * coordinates — and "what is documented about X, including the things we cannot place" is the
 * exact question this room exists to answer (design-direction-v9-surfaces.md §4.2, and the
 * epic's first binding correction). So rows are built from a catalog that keeps ungeocoded
 * records: full `PublicEntityView` today, or the search_index slim when `evidenceInputs` is
 * projected on active-release docs.
 *
 * THE TIER IS NEVER READ OUT OF THE INDEX. The index carries evidence inputs, and both catalog
 * paths derive the tier with `confidenceTierFromEvidenceInputs`. Explore and Records therefore
 * apply the same current grading rule instead of trusting a cached conclusion.
 *
 * The filter VOCABULARY, though, must not drift from the Lens. Every label and bucket here is
 * derived by calling the same shared modules Explore calls — `kindFamilyFor`,
 * `kindFamilyEncodingFor`, `resolveEntityEraBuckets`, `recordConfidenceTier`, `getTopicLabel` — never
 * by a local copy of the list. `build-records-index.test.ts` asserts that on drift.
 */
import {
  matchesExcept,
  recordsComparator,
  recordsOrderIsChronological,
  earliestDecade,
  type RecordFacts,
  type CollectionFacts,
} from './records-matching';
import { recordEvidenceInputs } from '@repo/public-contracts/evidence';
import { getTopicLabel, isValidTopicId } from '@repo/domain/taxonomy/topics';
import {
  findUsStateByPostalCode,
  findUsStateFromJurisdictionLabel,
} from '@repo/domain/map/geography';
import type { PublicSearchIndexDoc } from '@repo/domain/search';
import type { PublicEntityView } from '../../data/public-seed';
import {
  confidenceTierFromEvidenceInputs,
  recordConfidenceTier,
  type ConfidenceTier,
} from '../map-experience/build-explore-map-source';
import { resolveEntityEraBuckets } from '../map-experience/entity-era-facts';
import { geoAnchorFor } from '../map-experience/entity-geo';
import { canStandHere, staysOffPublicMap } from '../place/public-place-path';
import { publicRecordHref, placeSlugCollisionCounts } from '../place/place-slug';
import {
  EVIDENCE_FLOORS,
  floorLabel,
  gradeDescription,
  gradeForConfidence,
  meetsEvidenceFloor,
  type EvidenceFloor,
  type EvidenceGrade,
} from '../map-experience/evidence-grade';
import { kindFamilyFor, resolveMapTone, type MapKindFamily } from '../map-experience/kind-encoding';
import { kindFilterLabel } from '../map-experience/filters';
import { formatResultSummary } from '../discovery/result-summary';
import {
  buildChronologyPage,
  chronologyOrder,
  type ChronologyPage,
} from '../discovery/collection-chronology';
import { exploreHrefFromRecordsQuery } from '../discovery/explore-collection';
import { nearestQuery } from './nearest-query';
import {
  decadeLabel,
  documentedDecades,
  periodIsActive,
  periodIsInvalid,
  periodLabel,
} from '../discovery/collection-period';
import {
  NO_COLLECTION,
  collectionIsUnresolved,
  collectionMemberIds,
  collectionStateMessage,
  type CollectionDescriptor,
} from '../discovery/story-collection';
import {
  EMPTY_RECORDS_QUERY,
  RECORDS_FILTER_KEYS,
  isRecordsCombinationQuery,
  recordsHref,
  type RecordsFilterKey,
  type RecordsQuery,
} from './records-query';

/** Arrival query Place pages understand (`from=list` + shared DiscoveryState keys). */
function recordsArrivalQuery(query: RecordsQuery): string {
  const params = new URLSearchParams();
  params.set('from', 'list');
  if (query.q.length > 0) params.set('q', query.q);
  if (query.sort !== 'discovery') params.set('sort', query.sort);
  // The shuffle rides along so Return and previous/next follow the order the reader saw.
  if (query.seed.length > 0 && query.sort === 'discovery' && query.q.length === 0) {
    params.set('seed', query.seed);
  }
  if (query.kind.length > 0) params.set('kind', query.kind);
  if (query.era.length > 0) params.set('era', query.era);
  if (query.state.length > 0) params.set('state', query.state);
  if (query.topic.length > 0) params.set('topic', query.topic);
  if (query.status.length > 0) params.set('status', query.status);
  if (query.evidence.length > 0) params.set('evidence', query.evidence);
  if (query.collection.length > 0) params.set('collection', query.collection);
  if (query.periodStart.length > 0) params.set('periodStart', query.periodStart);
  if (query.periodEnd.length > 0) params.set('periodEnd', query.periodEnd);
  if (query.includeUndated) params.set('includeUndated', '1');
  // The layout rides along so Return restores the chronology a reader left, not the index.
  if (query.layout === 'chronology') params.set('layout', 'chronology');
  // Bare from=list is enough to mark the handoff; keep it even when unnarrowed.
  return params.toString();
}

function withArrivalQuery(href: string, query: string): string {
  if (query.length === 0) return href;
  return href.includes('?') ? `${href}&${query}` : `${href}?${query}`;
}

/** 100 per page, stated in the design law. Page two is its own URL, never client state. */
export const RECORDS_PAGE_SIZE = 100;

// The query vocabulary lives in `records-query.ts` so the edge proxy can canonicalize `/records`
// without importing the catalog modules below. These names are the contract `/search` and
// `/history` redirect into (`mapSearchQueryToRecordsHref`, `mapHistoryQueryToRecordsHref`), so
// renaming one breaks a previously public URL.
export {
  EMPTY_RECORDS_QUERY,
  RECORDS_FILTER_KEYS,
  parseRecordsQuery,
  recordsHref,
  type RecordsFilterKey,
  type RecordsQuery,
  type RecordsSort,
} from './records-query';

export type RecordsRow = {
  readonly id: string;
  readonly href: string;
  readonly name: string;
  /** City/campus label, or the jurisdiction when the record has no finer place. */
  readonly place: string;
  readonly era: string;
  readonly kindFamily: MapKindFamily;
  /** Raw kind and tone, so the row can draw the same `KindGlyph` the Explore results rail draws. */
  readonly kind: string;
  readonly mapTone: string | undefined;
  /** `null` is an honest ungraded record, never silently promoted to C. */
  readonly grade: EvidenceGrade | null;
  readonly gradeDescription: string;
  /** The stored tier behind the letter, so the row can draw the same evidence meter the Explore
   *  results rail, the record sheet and the record page draw. */
  readonly confidenceTier: ConfidenceTier;
  /** Known map availability for this released plate; omitted by legacy callers. */
  readonly mappable?: boolean;
  readonly documentedDecades?: readonly string[];
  /** The record's own summary, cut to a length one row can show. Empty when it has none. */
  readonly summary: string;
  /**
   * Distinct publishers cited on the record (the lineages the grade rule counts). `undefined`
   * when the catalog row carries no evidence inputs, which is not the same as zero.
   */
  readonly sourceCount: number | undefined;
};

export type RecordsFacet = {
  readonly id: string;
  readonly label: string;
  readonly count: number;
  readonly href: string;
  /** True when `href` leads to a narrowing crawlers must not follow (see `recordsQueryIndexable`). */
  readonly nofollow: boolean;
};

/** One active constraint, with the words that say why the set is narrowed. */
export type RecordsConstraint = {
  readonly key: RecordsFilterKey | 'q' | 'collection' | 'period';
  readonly label: string;
  readonly clearHref: string;
};

/** An explicit absence or error the page renders instead of a result list. */
export type RecordsNotice = {
  readonly kind: 'collection' | 'period';
  readonly state: 'unknown' | 'unavailable' | 'missing' | 'invalid';
  readonly message: string;
};

/** One decade a reader can jump to: the page it starts on, with an anchor at its first row. */
export type RecordsDecadeJump = {
  /** `null` is the undated group, which sits after every dated one. */
  readonly decade: number | null;
  readonly label: string;
  readonly page: number;
  readonly href: string;
};

/** The anchor id the first row (or the timeline band) of a decade carries. */
export function decadeAnchor(decade: number | null): string {
  return decade === null ? 'decade-undated' : `decade-${decade}`;
}

export type RecordsIndex = {
  readonly query: RecordsQuery;
  readonly rows: readonly RecordsRow[];
  /** Every record the narrowing matches, on any page: the set the map beside the list lights. */
  readonly matchedIds: readonly string[];
  readonly totalMatched: number;
  readonly totalAll: number;
  readonly page: number;
  readonly pageCount: number;
  readonly countLabel: string;
  readonly canonicalPath: string;
  /** Whether this narrowing may be indexed and crawled (see `recordsQueryIndexable`). */
  readonly indexable: boolean;
  readonly previousHref: string | undefined;
  readonly nextHref: string | undefined;
  readonly facets: Readonly<Record<RecordsFilterKey, readonly RecordsFacet[]>>;
  readonly constraints: readonly RecordsConstraint[];
  readonly clearAllHref: string;
  /** Hands the current narrowing to Explore. */
  readonly atlasHref: string;
  /** Matched records the current map plate draws; Explore's count must equal it. */
  readonly mappableMatched: number;
  /** Matched records with no documented decade: the timeline's Undated band. */
  readonly undatedMatched: number;
  /** Records every other filter keeps that a decade range leaves out for having no decade. */
  readonly undatedExcluded: number;
  /** The resolved named collection (`none` when the whole archive is the collection). */
  readonly collection: CollectionDescriptor;
  /** Set when the collection or period cannot be shown; never a silently widened list. */
  readonly notice: RecordsNotice | undefined;
  /** Same collection, other representation: native links that keep every other narrowing. */
  readonly indexHref: string;
  readonly chronologyHref: string;
  /** Lifts the period only (bounds and includeUndated), keeping q, facets, sort and layout. */
  readonly periodClearHref: string;
  /** Every decade in the matched set, in reading order; empty unless the order is by time. */
  readonly decadeJumps: readonly RecordsDecadeJump[];
  /** Present for `layout=chronology`: the page's rows grouped by documented decade. */
  readonly chronology: ChronologyPage<RecordsRow> | undefined;
  /**
   * A search that matched nothing, respelled with the nearest words the records hold, when that
   * spelling does match under the same filters (`nearest-query.ts`). An offer, never applied.
   */
  readonly didYouMean?: { readonly q: string; readonly count: number; readonly href: string };
};

function humanize(value: string): string {
  return value
    .split(/[_-]/)
    .filter((word) => word.length > 0)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Whether a narrowing is a page search engines should index and crawl through: the inverse of
 * `isRecordsCombinationQuery`, so the page's `noindex, nofollow`, the facet links' `nofollow` and
 * robots.txt's `/records?*&` Disallow all cover the same URLs. Free text, two or more facets, and
 * a facet plus a page number are combinations; the bare list, single-facet narrowings and plain
 * pagination stay indexable. Readers can still build any combination; only crawlers are turned
 * away.
 */
export function recordsQueryIndexable(query: Partial<RecordsQuery>): boolean {
  return !isRecordsCombinationQuery({ ...EMPTY_RECORDS_QUERY, ...query });
}

/**
 * Minimal catalog row for Records. Full entities and search_index docs both adapt into this.
 * Keeps ungeocoded records (unlike ExploreMapFeature).
 */
export type RecordsCatalogEntry = {
  readonly id: string;
  readonly displayName: string;
  readonly kind: string;
  readonly summary: string;
  readonly jurisdictionLabel: string;
  readonly locationLabel: string;
  readonly topicTags: readonly string[];
  readonly topicIds?: readonly string[];
  readonly eraBuckets?: readonly string[];
  readonly status?: string;
  readonly confidenceTier: ConfidenceTier;
  readonly mappable: boolean;
  readonly locationPrecision?: string;
  /** Distinct cited publishers; absent when the source row carries no evidence inputs. */
  readonly sourceCount?: number;
};

/**
 * True when search_index docs carry the projected grading inputs (backfill or new publishes).
 *
 * Coverage is measured on `evidenceInputs`, never on a graded tier. A row that carries only the
 * retired `facets.confidenceTier` reads as uncovered on purpose: serving a cached conclusion is
 * the defect this replaced, and falling back to full entities here is slower but honest.
 */
export function searchIndexReadyForRecords(
  docs: readonly PublicSearchIndexDoc[],
  /** Require this share of docs to carry the inputs before leaving full-entity hydrate. */
  minCoverage = 0.95,
): boolean {
  if (docs.length === 0) return false;
  let withInputs = 0;
  for (const doc of docs) {
    if (doc.evidenceInputs !== undefined) withInputs += 1;
  }
  return withInputs / docs.length >= minCoverage;
}

export function recordsCatalogFromEntity(entity: PublicEntityView): RecordsCatalogEntry {
  const eraBuckets = resolveEntityEraBuckets({
    ...(entity.eraBuckets !== undefined ? { eraBuckets: entity.eraBuckets } : {}),
    ...(entity.era !== undefined ? { era: entity.era } : {}),
    ...(entity.eventWindow !== undefined ? { eventWindow: entity.eventWindow } : {}),
    ...(entity.statusHistory !== undefined ? { statusHistory: entity.statusHistory } : {}),
    claims: entity.claims,
  });
  return {
    id: entity.id,
    displayName: entity.displayName,
    kind: entity.kind,
    summary: entity.summary,
    jurisdictionLabel: entity.jurisdictionLabel,
    locationLabel: entity.locationLabel,
    topicTags: entity.topicTags,
    ...(entity.topicIds !== undefined ? { topicIds: entity.topicIds } : {}),
    eraBuckets,
    ...(entity.status !== undefined ? { status: entity.status } : {}),
    confidenceTier: recordConfidenceTier(entity.claims),
    sourceCount: recordEvidenceInputs(entity.claims).citedLineageKeys.length,
    mappable: carriesPublicMapAnchor(entity),
    ...(entity.locationPrecision !== undefined
      ? { locationPrecision: entity.locationPrecision }
      : {}),
  };
}

export function recordsCatalogFromSearchDoc(doc: PublicSearchIndexDoc): RecordsCatalogEntry {
  const summary = doc.summary?.trim() ?? '';
  const jurisdictionLabel = doc.jurisdictionState?.trim() ?? '';
  return {
    id: doc.id,
    displayName: doc.displayName,
    kind: doc.kind,
    summary,
    jurisdictionLabel,
    locationLabel: '',
    topicTags: doc.topicTags,
    ...(doc.topicIds !== undefined ? { topicIds: doc.topicIds } : {}),
    eraBuckets: doc.eraBuckets,
    ...(doc.status !== undefined ? { status: doc.status } : {}),
    // The one rule, applied at read time over cached INPUTS — the same call Explore, the record
    // page and the phone make over live claims. A tier is never read out of the index.
    confidenceTier:
      doc.evidenceInputs === undefined
        ? 'unrated'
        : confidenceTierFromEvidenceInputs(doc.evidenceInputs),
    ...(doc.evidenceInputs === undefined
      ? {}
      : { sourceCount: doc.evidenceInputs.citedLineageKeys.length }),
    mappable:
      !staysOffPublicMap({ displayName: doc.displayName }) &&
      typeof doc.geohash === 'string' &&
      doc.geohash.length > 0,
  };
}

function carriesPublicMapAnchor(entity: PublicEntityView): boolean {
  if (staysOffPublicMap(entity)) return false;
  return entity.geoAnchor !== undefined || geoAnchorFor(entity.id) !== undefined;
}

/** Long enough for a search snippet window; the row clamps what it draws to one line. */
const ROW_SUMMARY_MAX = 320;

function rowSummary(summary: string): string {
  const text = summary.replace(/\s+/g, ' ').trim();
  if (text.length <= ROW_SUMMARY_MAX) return text;
  const cut = text.slice(0, ROW_SUMMARY_MAX);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), ROW_SUMMARY_MAX - 40))}…`;
}

/** The decade a row states: its earliest documented one, not whichever bucket was stored first. */
function earliestEraLabel(eraBuckets: readonly string[]): string {
  const decade = earliestDecade({ eraBuckets });
  return decade === null ? (eraBuckets[0] ?? 'Undated') : decadeLabel(decade);
}

/** `greenbook-<edition year>-<n>`: the id names the edition the listing was read from. */
const GREEN_BOOK_LISTING_ID = /^greenbook-(\d{4})-/;
/** The Green Book's first edition (1936) falls in this decade; a listing cannot be documented earlier. */
const GREEN_BOOK_FIRST_DECADE = 1930;

/**
 * A Green Book listing's only dated evidence is its edition. Releases published before the claim
 * year parser learned to skip street numbers stored the house number as a decade ("1510 South
 * St." became the 1510s); those decades are dropped here so no listing reads as colonial.
 * shortcut: read-time screen over stored buckets; drop it once every listing is republished.
 */
function screenListingDecades(id: string, eraBuckets: readonly string[]): readonly string[] {
  const edition = GREEN_BOOK_LISTING_ID.exec(id)?.[1];
  if (edition === undefined) return eraBuckets;
  const kept = eraBuckets.filter((bucket) => {
    const decade = Number.parseInt(bucket, 10);
    return Number.isFinite(decade) && decade >= GREEN_BOOK_FIRST_DECADE;
  });
  return kept.length > 0 ? kept : [decadeLabel(Math.floor(Number(edition) / 10) * 10)];
}

function toFacts(
  entry: RecordsCatalogEntry,
  collisions: ReadonlyMap<string, number>,
  drawnHrefs?: ReadonlyMap<string, string>,
): RecordFacts {
  const mapTone = resolveMapTone({
    topicTags: entry.topicTags,
    ...(entry.topicIds !== undefined ? { topicIds: entry.topicIds } : {}),
    displayName: entry.displayName,
  });
  const eraBuckets = screenListingDecades(entry.id, entry.eraBuckets ?? []);
  const confidenceTier = entry.confidenceTier;
  const state = findUsStateFromJurisdictionLabel(entry.jurisdictionLabel);
  const location = entry.locationLabel.trim();
  const place = location.length > 0 ? location : entry.jurisdictionLabel.trim();
  const topicSource = entry.topicIds ?? entry.topicTags;
  const standable = canStandHere({
    displayName: entry.displayName,
    kind: entry.kind,
    // The record page stands on the record's own summary, so the row must not invent one.
    summary: entry.summary,
    ...(entry.locationPrecision !== undefined
      ? { locationPrecision: entry.locationPrecision }
      : {}),
  });
  // The slim index lacks the precision and can disagree with the record on kind, so a `/place`
  // address guessed from it can be dead. The plate's address was resolved from the full record;
  // off the plate, `/entity/{id}` always resolves and forwards to the record's own address.
  const guessed = standable
    ? publicRecordHref(
        { id: entry.id, displayName: entry.displayName, kind: entry.kind },
        collisions,
      )
    : `/entity/${entry.id}`;
  const href =
    // `||`: a plate cached before `instrumentRecordHref` stopped returning '' still holds blanks.
    drawnHrefs === undefined ? guessed : drawnHrefs.get(entry.id) || `/entity/${entry.id}`;

  return {
    row: {
      id: entry.id,
      href,
      name: entry.displayName,
      // An honest blank, not an invented place: some records genuinely have no located anchor,
      // and that is the population this index exists to keep visible.
      place: place.length > 0 ? place : 'Place not recorded',
      era: earliestEraLabel(eraBuckets),
      kindFamily: kindFamilyFor(entry.kind),
      kind: entry.kind,
      mapTone,
      grade: gradeForConfidence(confidenceTier),
      gradeDescription: gradeDescription(gradeForConfidence(confidenceTier)),
      confidenceTier,
      summary: rowSummary(entry.summary),
      sourceCount: entry.sourceCount,
    },
    eraBuckets,
    topicIds: topicSource.filter(isValidTopicId),
    confidenceTier,
    statePostal: state === undefined ? undefined : state.postalCode,
    stateName: state === undefined ? undefined : state.name,
    status: entry.status ?? '',
    haystack: `${entry.displayName} ${entry.summary} ${place}`.toLowerCase(),
    mappable: entry.mappable,
  };
}

function isRecordsCatalogEntry(value: unknown): value is RecordsCatalogEntry {
  return (
    typeof value === 'object' &&
    value !== null &&
    'confidenceTier' in value &&
    'mappable' in value &&
    'jurisdictionLabel' in value &&
    'locationLabel' in value
  );
}

function isSearchIndexDoc(value: unknown): value is PublicSearchIndexDoc {
  return (
    typeof value === 'object' &&
    value !== null &&
    'releaseId' in value &&
    'nameLower' in value &&
    'claimCount' in value
  );
}

export type RecordsCatalogInput =
  readonly PublicEntityView[] | readonly PublicSearchIndexDoc[] | readonly RecordsCatalogEntry[];

function toRecordsCatalog(catalog: RecordsCatalogInput): readonly RecordsCatalogEntry[] {
  if (catalog.length === 0) return [];
  const first = catalog[0];
  if (isRecordsCatalogEntry(first)) {
    return catalog as readonly RecordsCatalogEntry[];
  }
  if (isSearchIndexDoc(first)) {
    return (catalog as readonly PublicSearchIndexDoc[]).map(recordsCatalogFromSearchDoc);
  }
  return (catalog as readonly PublicEntityView[]).map(recordsCatalogFromEntity);
}

/** Values a facet key takes on one record, so counting is one shared loop. */
function valuesFor(facts: RecordFacts, key: RecordsFilterKey): readonly string[] {
  switch (key) {
    case 'kind':
      return [facts.row.kindFamily];
    case 'era':
      return facts.eraBuckets;
    case 'state':
      return facts.statePostal === undefined ? [] : [facts.statePostal];
    case 'topic':
      return facts.topicIds;
    case 'status':
      return facts.status.length > 0 ? [facts.status] : [];
    case 'evidence':
      // A record counts toward every floor it clears, which is what makes the chip counts read
      // as "how many would I still have" rather than "how many are exactly this grade".
      return EVIDENCE_FLOORS.filter(
        (floor) => floor !== 'any' && meetsEvidenceFloor(facts.confidenceTier, floor),
      );
  }
}

function labelFor(key: RecordsFilterKey, value: string, stateNames: Map<string, string>): string {
  switch (key) {
    case 'kind':
      return kindFilterLabel(value);
    case 'era':
      return value;
    case 'state':
      return stateNames.get(value) ?? value;
    case 'topic':
      return getTopicLabel(value) ?? humanize(value);
    case 'status':
      return humanize(value);
    case 'evidence':
      return floorLabel(value as EvidenceFloor);
  }
}

/** The nearest spelling that does match, for a search that matched nothing. */
function respelled(
  facts: readonly RecordFacts[],
  matched: number,
  query: RecordsQuery,
  members: ReadonlySet<string> | undefined,
): RecordsIndex['didYouMean'] {
  if (matched > 0 || query.q.length === 0) return undefined;
  const q = nearestQuery(
    query.q,
    facts.map((record) => record.haystack),
  );
  if (q === null) return undefined;
  const respelledQuery = { ...query, q, page: 1 };
  const count = facts.filter((record) =>
    matchesExcept(record, respelledQuery, 'none', members),
  ).length;
  return count > 0 ? { q, count, href: recordsHref(respelledQuery) } : undefined;
}

/**
 * Builds everything `/records` renders for one request.
 *
 * Facet counts are computed with that facet's own constraint lifted, which is what makes the
 * chip bar usable: with `kind=people` active, the Places chip still shows how many records you
 * would get by switching to it, rather than zero.
 *
 * Accepts either full entities (tests + pre-backfill fallback) or slim search_index docs.
 */
export function buildRecordFacts(catalog: RecordsCatalogInput): readonly RecordFacts[] {
  const entries = toRecordsCatalog(catalog);
  const collisions = placeSlugCollisionCounts(entries);
  return entries.map((entry) => toFacts(entry, collisions));
}

export function buildCollectionFacts(
  catalog: RecordsCatalogInput,
  drawableIds?: ReadonlySet<string>,
): readonly CollectionFacts[] {
  return buildRecordFacts(catalog).map(
    ({ row, eraBuckets, topicIds, confidenceTier, statePostal, status, haystack, mappable }) => ({
      row: { id: row.id, name: row.name, kind: row.kind, mapTone: row.mapTone },
      eraBuckets,
      topicIds,
      confidenceTier,
      statePostal,
      status,
      haystack,
      mappable: drawableIds === undefined ? mappable : drawableIds.has(row.id),
    }),
  );
}

export function buildRecordsIndex(
  catalog:
    readonly PublicEntityView[] | readonly PublicSearchIndexDoc[] | readonly RecordsCatalogEntry[],
  query: RecordsQuery,
  /** Records the current map plate draws, each with the address the plate resolved for it. */
  drawableIds?: ReadonlyMap<string, string>,
  /**
   * The resolved named collection for `query.collection`. Omitted for the whole archive. A named
   * query with a missing or unresolved descriptor matches nothing, never everything.
   */
  collection: CollectionDescriptor = NO_COLLECTION,
): RecordsIndex {
  const entries = toRecordsCatalog(catalog);
  const collisions = placeSlugCollisionCounts(entries);
  const facts = entries.map((entry) => toFacts(entry, collisions, drawableIds));
  const stateNames = new Map<string, string>();
  for (const record of facts) {
    if (record.statePostal !== undefined && record.stateName !== undefined) {
      stateNames.set(record.statePostal, record.stateName);
    }
  }
  const members = collectionMemberIds(collection);
  const period = {
    start: query.periodStart,
    end: query.periodEnd,
    includeUndated: query.includeUndated,
  };

  const matched = facts
    .filter((record) => matchesExcept(record, query, 'none', members))
    .sort(recordsComparator(query));
  const didYouMean = respelled(facts, matched.length, query, members);
  const mappableMatched = matched.filter((record) =>
    drawableIds === undefined ? record.mappable : drawableIds.has(record.row.id),
  ).length;

  const facets = Object.fromEntries(
    RECORDS_FILTER_KEYS.map((key) => {
      const counts = new Map<string, number>();
      for (const record of facts) {
        if (!matchesExcept(record, query, key, members)) continue;
        for (const value of valuesFor(record, key)) {
          counts.set(value, (counts.get(value) ?? 0) + 1);
        }
      }
      const active = query[key];
      const options: RecordsFacet[] = [...counts.entries()]
        .map(([value, count]) => {
          // Selecting a filter returns to page one: page 4 of the old set is not page 4 of the
          // new one, and a reader who lands on an empty page reads it as an empty archive.
          const target = { ...query, [key]: active === value ? '' : value, page: 1 };
          return {
            id: value,
            label: labelFor(key, value, stateNames),
            count,
            href: recordsHref(target),
            nofollow: !recordsQueryIndexable(target),
          };
        })
        .sort((a, b) => {
          // A floor is an ordered scale, so it reads in scale order. Sorting it by count puts
          // "A only" between "B and up" and "C and up", which reads as three unrelated chips.
          if (key === 'evidence') {
            return (
              EVIDENCE_FLOORS.indexOf(a.id as EvidenceFloor) -
              EVIDENCE_FLOORS.indexOf(b.id as EvidenceFloor)
            );
          }
          // The active option is pinned first. Sorted purely by count, a narrow constraint like
          // `state=OK` falls outside the chips the room shows, so the one chip that would clear
          // it is the one chip the reader cannot see.
          if (a.id === active) return -1;
          if (b.id === active) return 1;
          return b.count - a.count || a.label.localeCompare(b.label);
        });
      return [key, Object.freeze(options)];
    }),
  ) as Record<RecordsFilterKey, readonly RecordsFacet[]>;

  const pageCount = Math.max(1, Math.ceil(matched.length / RECORDS_PAGE_SIZE));
  const page = Math.min(query.page, pageCount);
  const start = (page - 1) * RECORDS_PAGE_SIZE;
  const discoveryQuery = recordsArrivalQuery(query);
  const toRow = (record: RecordFacts): RecordsRow => ({
    ...record.row,
    href: withArrivalQuery(record.row.href, discoveryQuery),
    mappable: drawableIds === undefined ? record.mappable : drawableIds.has(record.row.id),
    documentedDecades: record.eraBuckets,
  });
  // Chronology pages the same bounded rows the index does, in displayed chronology order, so a
  // record's previous/next and the page boundaries both follow what the reader sees.
  const ordered = query.layout === 'chronology' ? chronologyOrder(matched, query) : undefined;
  const chronology = ordered
    ? buildChronologyPage(ordered, start, start + RECORDS_PAGE_SIZE, toRow)
    : undefined;
  const jumpHref = (decade: number | null, target: number) =>
    `${recordsHref({ ...query, page: target })}#${decadeAnchor(decade)}`;
  const decadeJumps: RecordsDecadeJump[] = [];
  if (chronology !== undefined) {
    for (const item of chronology.coverage) {
      decadeJumps.push({
        decade: item.decade,
        label: decadeLabel(item.decade),
        page: item.page,
        href: jumpHref(item.decade, item.page),
      });
    }
    if (chronology.undatedPage !== null) {
      decadeJumps.push({
        decade: null,
        label: 'Undated',
        page: chronology.undatedPage,
        href: jumpHref(null, chronology.undatedPage),
      });
    }
  } else if (recordsOrderIsChronological(query)) {
    // The list read in time order: a decade starts where its first record falls.
    const seen = new Set<number | null>();
    matched.forEach((record, index) => {
      const decade = earliestDecade(record);
      if (seen.has(decade)) return;
      seen.add(decade);
      const target = Math.floor(index / RECORDS_PAGE_SIZE) + 1;
      decadeJumps.push({
        decade,
        label: decade === null ? 'Undated' : decadeLabel(decade),
        page: target,
        href: jumpHref(decade, target),
      });
    });
  }
  const rows = ordered
    ? ordered.slice(start, start + RECORDS_PAGE_SIZE).map((entry) => toRow(entry.facts))
    : matched.slice(start, start + RECORDS_PAGE_SIZE).map(toRow);

  const noticeState =
    collection.state === 'unknown' ||
    collection.state === 'unavailable' ||
    collection.state === 'missing' ||
    collection.state === 'invalid'
      ? collection.state
      : undefined;
  const notice: RecordsNotice | undefined =
    noticeState !== undefined && collectionIsUnresolved(collection)
      ? {
          kind: 'collection',
          state: noticeState,
          message: collectionStateMessage(collection) ?? '',
        }
      : query.collection.length > 0 && collection.state === 'none'
        ? {
            kind: 'collection',
            state: 'unavailable',
            message:
              collectionStateMessage({ state: 'unavailable', slug: '' }) ??
              'This collection could not be read.',
          }
        : periodIsInvalid(period)
          ? {
              kind: 'period',
              state: 'invalid',
              message:
                'The decade range in this address is not readable. Decades are four-digit multiples of ten such as 1880. No records are shown until it is fixed or cleared.',
            }
          : undefined;

  const constraints: RecordsConstraint[] = [];
  // The search echo leads the row: it is what the reader typed, every other chip narrows it.
  if (query.q.length > 0) {
    constraints.push({
      key: 'q',
      label: `“${query.q}”`,
      clearHref: recordsHref({ ...query, q: '', page: 1 }),
    });
  }
  if (collection.state === 'live') {
    constraints.push({
      key: 'collection',
      label: `Linked from “${collection.title}”`,
      clearHref: recordsHref({ ...query, collection: '', page: 1 }),
    });
  } else if (query.collection.length > 0) {
    constraints.push({
      key: 'collection',
      label: 'Story collection unavailable',
      clearHref: recordsHref({ ...query, collection: '', page: 1 }),
    });
  }
  if (periodIsActive(period)) {
    constraints.push({
      key: 'period',
      label: periodLabel(period),
      clearHref: recordsHref({
        ...query,
        periodStart: '',
        periodEnd: '',
        includeUndated: false,
        page: 1,
      }),
    });
  }
  for (const key of RECORDS_FILTER_KEYS) {
    const value = query[key];
    if (value.length === 0) continue;
    constraints.push({
      key,
      label: labelFor(key, value, stateNames),
      clearHref: recordsHref({ ...query, [key]: '', page: 1 }),
    });
  }

  return {
    query: { ...query, page },
    rows,
    ...(didYouMean === undefined ? {} : { didYouMean }),
    matchedIds: matched.map((record) => record.row.id),
    totalMatched: matched.length,
    totalAll: facts.length,
    page,
    pageCount,
    countLabel: formatResultSummary({
      matched: matched.length,
      total: facts.length,
      singular: 'record',
      plural: 'records',
    }),
    // The shuffle seed is per visit and a map selection is one reader's way back; neither is
    // part of what the page is.
    canonicalPath: recordsHref({ ...query, page, seed: '', selected: '', place: '' }),
    indexable: recordsQueryIndexable(query),
    previousHref: page > 1 ? recordsHref({ ...query, page: page - 1 }) : undefined,
    nextHref: page < pageCount ? recordsHref({ ...query, page: page + 1 }) : undefined,
    facets,
    constraints,
    clearAllHref: recordsHref({}),
    atlasHref: buildAtlasHref(query),
    mappableMatched,
    undatedMatched: matched.filter((record) => documentedDecades(record.eraBuckets).length === 0)
      .length,
    undatedExcluded:
      periodIsActive(period) && !period.includeUndated && !periodIsInvalid(period)
        ? facts.filter(
            (record) =>
              documentedDecades(record.eraBuckets).length === 0 &&
              matchesExcept(record, query, 'period', members),
          ).length
        : 0,
    collection,
    notice,
    indexHref: recordsHref({
      ...query,
      layout: 'index',
      page: query.layout === 'index' ? page : 1,
    }),
    chronologyHref: recordsHref({
      ...query,
      layout: 'chronology',
      page: query.layout === 'chronology' ? page : 1,
    }),
    periodClearHref: recordsHref({
      ...query,
      periodStart: '',
      periodEnd: '',
      includeUndated: false,
      page: 1,
    }),
    decadeJumps,
    chronology,
  };
}

export type RecordsNeighborLink = {
  readonly id: string;
  readonly name: string;
  readonly href: string;
};

export type RecordsNeighbors = {
  readonly previous?: RecordsNeighborLink;
  readonly next?: RecordsNeighborLink;
  readonly index: number;
  readonly total: number;
};

/**
 * Prev/next within the Records narrowing (same order as the list), for Place discovery stepping.
 * Does not build facets — filter + adjacency only.
 */
export function findRecordsNeighbors(
  catalog:
    readonly PublicEntityView[] | readonly PublicSearchIndexDoc[] | readonly RecordsCatalogEntry[],
  query: RecordsQuery,
  entityId: string,
  arrivalQuery = '',
  /** Resolved member ids of `query.collection`; without them a named collection has no records. */
  members?: ReadonlySet<string>,
  /** The plate's resolved addresses (`loadDrawnRecordHrefs`), the same ones the register links. */
  drawnHrefs?: ReadonlyMap<string, string>,
): RecordsNeighbors | undefined {
  const entries = toRecordsCatalog(catalog);
  const collisions = placeSlugCollisionCounts(entries);
  const inCollection = entries
    .map((entry) => toFacts(entry, collisions, drawnHrefs))
    .filter((record) => matchesExcept(record, query, 'none', members))
    .sort(recordsComparator(query));
  // Stepping follows the displayed order: decade groups for chronology, the sort otherwise.
  const matched =
    query.layout === 'chronology'
      ? chronologyOrder(inCollection, query).map((entry) => entry.facts)
      : inCollection;
  const index = matched.findIndex((record) => record.row.id === entityId);
  if (index < 0 || matched.length === 0) return undefined;

  const linkAt = (at: number): RecordsNeighborLink | undefined => {
    const row = matched[at]?.row;
    if (!row) return undefined;
    return {
      id: row.id,
      name: row.name,
      href: withArrivalQuery(row.href, arrivalQuery),
    };
  };

  const previous = index > 0 ? linkAt(index - 1) : undefined;
  const next = index < matched.length - 1 ? linkAt(index + 1) : undefined;

  return {
    ...(previous !== undefined ? { previous } : {}),
    ...(next !== undefined ? { next } : {}),
    index,
    total: matched.length,
  };
}

/**
 * Hands the current narrowing to Explore. Every key must stay inside
 * `EXPLORE_URL_PARAM_KEYS` / the edge allowlist — a param this function invents is stripped by
 * middleware before Explore ever sees it, silently widening the set.
 *
 * `topic` becomes `theme` (Lens name for the same controlled topic id).
 * `evidence` becomes `floor` (and-up grade predicate; not exact-match `confidence`).
 */
export function buildAtlasHref(query: RecordsQuery): string {
  return exploreHrefFromRecordsQuery(query);
}

/** Exported for the drift test: the postal codes this index can actually filter on. */
export function knownStatePostalCode(code: string): boolean {
  return findUsStateByPostalCode(code) !== undefined;
}
