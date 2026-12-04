/**
 * What every record family shares: which family owns a kind, and the reader's way back into the
 * list or map they arrived from (map and list hrefs, list prev/next).
 *
 * Shared so each family derives its return paths from the same arrival rather than two copies
 * that drift.
 */
import {
  placeArrivalQuery,
  placeDiscoveryReturn,
  recordsQueryFromDiscovery,
  type DiscoveryState,
  type PlaceDiscoveryReturn,
} from '../lib/discovery/discovery-state';
import {
  findRecordsNeighbors,
  searchIndexReadyForRecords,
} from '../lib/records/build-records-index';
import type { WarmRecordCatalogs } from '../lib/public-data/source';
import { peekStoryCollectionSource } from '../lib/stories/source';
import {
  peekExploreMapSource,
  type ExploreMapSource,
} from '../lib/map-experience/build-explore-map-source';
import {
  collectionMemberIds,
  resolveStoryCollection,
  storyCollectionSlug,
} from '../lib/discovery/story-collection';

/** The public families a released record can address. */
export type RecordFamily = 'place' | 'invention';

/** The family that owns a record of this kind. */
export function familyForKind(kind: string | undefined): RecordFamily {
  return kind === 'invention' ? 'invention' : 'place';
}

type ListNeighbors = Parameters<typeof placeDiscoveryReturn>[2];

const NO_DRAWN_HREFS: ReadonlyMap<string, string> = new Map();
const hrefsByMap = new WeakMap<ExploreMapSource, ReadonlyMap<string, string>>();

function warmDrawnHrefs(warm: WarmRecordCatalogs): ReadonlyMap<string, string> {
  const source = warm.entities === undefined ? undefined : peekExploreMapSource(warm.entities);
  if (source === undefined) return NO_DRAWN_HREFS;
  const existing = hrefsByMap.get(source);
  if (existing !== undefined) return existing;
  const hrefs = new Map(
    source.featureCollection.features.map(
      (feature) => [feature.properties.entityId, feature.properties.href] as const,
    ),
  );
  hrefsByMap.set(source, hrefs);
  return hrefs;
}

/** Previous/next is an enhancement, not a reason to fetch either catalog from a record page. */
function recordListNeighbors(
  arrival: DiscoveryState,
  entityId: string,
  warm: WarmRecordCatalogs | undefined,
): ListNeighbors {
  if (arrival.view !== 'list' || warm === undefined) return undefined;
  const catalog =
    warm.search !== undefined && searchIndexReadyForRecords(warm.search)
      ? warm.search
      : warm.entities;
  if (catalog === undefined) return undefined;
  const query = recordsQueryFromDiscovery(arrival);
  // A named collection steps through its own released members. When it cannot be resolved
  // (unknown story, failed read, malformed token) there is no list to step through; the arrival
  // never falls back to stepping through the whole archive.
  let members: ReadonlySet<string> | undefined;
  if (query.collection !== '') {
    const slug = storyCollectionSlug(query.collection);
    if (slug === undefined) return undefined;
    members = collectionMemberIds(
      resolveStoryCollection(
        peekStoryCollectionSource(warm.release, slug),
        new Set((catalog as readonly { readonly id: string }[]).map((entry) => entry.id)),
      ),
    );
    if (members === undefined) return undefined;
  }
  const found = findRecordsNeighbors(
    catalog,
    query,
    entityId,
    placeArrivalQuery(arrival, 'list'),
    members,
    warmDrawnHrefs(warm),
  );
  if (!found) return undefined;
  return {
    ...(found.previous
      ? { previous: { href: found.previous.href, name: found.previous.name } }
      : {}),
    ...(found.next ? { next: { href: found.next.href, name: found.next.name } } : {}),
    index: found.index,
    total: found.total,
  };
}

/** Shared return builder so every family derives its map/list paths from the same arrival. */
export function recordDiscoveryReturn(
  entityId: string,
  arrival: DiscoveryState,
  mapped: boolean,
  warm: WarmRecordCatalogs | undefined,
): PlaceDiscoveryReturn {
  return placeDiscoveryReturn(
    entityId,
    arrival,
    recordListNeighbors(arrival, entityId, warm),
    mapped,
  );
}
