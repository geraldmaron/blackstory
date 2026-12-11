import { encodeCollectionCatalog } from '../../lib/discovery/collection-catalog-wire';
import {
  buildCollectionFacts,
  type RecordsCatalogInput,
} from '../../lib/records/build-records-index';
/**
 * The Explore catalog: the release-wide, reader-independent half of the Explore view model, served
 * by `GET /atlas/catalog` and fetched once by the client.
 *
 * The catalog is separate from the shell because nothing in this payload depends on the request:
 * it is the same bytes for every reader until the release changes. It lives behind a route handler
 * that sets its own `Cache-Control` (route handlers keep theirs; dynamic pages have it overwritten
 * with no-store), and the page ships only the request-scoped shell (`AtlasShellModel`).
 *
 * Server-only: reaches the history graph seed (`node:crypto`) and the articles read. The
 * client-safe assembly of shell + catalog into a view model is in `explore-view-model-wire.ts`.
 */
import { resolveHistoryGraphReleaseArtifact } from '../../data/history-graph-seed';
import { listPublicEntities, type PublicEntityView } from '../../data/public-seed';
import { resolveCitesEdgeIndex } from '../../lib/stories/source';
import type { PublicReadSource } from '../../lib/public-data/source';
import type { CitesEdgeIndex } from '../../lib/release/build-cites-edge';
import {
  buildExploreMapSource,
  exploreMapSourceFor,
} from '../../lib/map-experience/build-explore-map-source';
import { buildUnmappedPaletteRecords } from '../../lib/map-experience/build-palette-records';
import { buildEdgeLineCatalog } from './explore-view-model';
import type { AtlasCatalogPayload } from './explore-view-model-wire';

export { ATLAS_CATALOG_PATH } from './explore-view-model-wire';

/**
 * What the CDN is told. `s-maxage` is the edge TTL (one hour, the same freshness bound
 * `/entity/[id]` already accepts); `stale-while-revalidate` lets a hit past the hour serve the
 * old copy while one request refreshes it, so a regional cache miss is still not a wait;
 * `max-age` lets the browser reuse it across client-side navigations back to `/` for a few
 * minutes. Vercel strips the CDN directives before the response reaches the browser.
 */
export const ATLAS_CATALOG_CACHE_CONTROL =
  'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';

export type AtlasCatalogReleaseMeta = {
  readonly releaseId: string;
  readonly generatedAt: string;
};

export function buildAtlasCatalogPayload(
  entities: readonly PublicEntityView[],
  artifact: Parameters<typeof buildEdgeLineCatalog>[0],
  citesEdge: CitesEdgeIndex,
  dataSource: PublicReadSource,
  collectionCatalog: RecordsCatalogInput = entities,
  releaseMeta?: AtlasCatalogReleaseMeta,
): AtlasCatalogPayload {
  const source = releaseMeta
    ? buildExploreMapSource(entities, releaseMeta)
    : exploreMapSourceFor(entities);
  const { edgeLineCatalog, availableDecades } = buildEdgeLineCatalog(artifact, entities);
  const mappedEntityIds = new Set(
    source.featureCollection.features.map((feature) => feature.properties.entityId),
  );
  return {
    collectionFacts: buildCollectionFacts(collectionCatalog, mappedEntityIds),
    schemaVersion: 1,
    releaseId: source.releaseId,
    generatedAt: source.generatedAt,
    dataSource,
    source,
    edgeLineCatalog,
    availableDecades,
    citesEdge,
    unmappedPaletteRecords: buildUnmappedPaletteRecords(entities, mappedEntityIds),
  };
}

/**
 * One serialized payload per catalog instance. `listPublicEntityViews` hands back the same array
 * reference for the life of its in-process TTL (30 min), so keying on the array means a burst of
 * CDN misses across regions builds and stringifies the 6 MB once per instance per TTL, not once
 * per miss. A WeakMap so a retired catalog takes its payload with it.
 */
export type AtlasCatalogTransport = 'raw' | 'story-references';

const payloadByCatalog = new WeakMap<
  readonly PublicEntityView[],
  WeakMap<RecordsCatalogInput, Map<string, Promise<string>>>
>();

export async function buildAtlasCatalogJson(
  entities: readonly PublicEntityView[] = listPublicEntities(),
  dataSource: PublicReadSource = 'none',
  collectionCatalog: RecordsCatalogInput = entities,
  transport: AtlasCatalogTransport = 'raw',
  releaseMeta?: AtlasCatalogReleaseMeta,
): Promise<string> {
  const existing = payloadByCatalog.get(entities);
  const byBibliography =
    existing ?? new WeakMap<RecordsCatalogInput, Map<string, Promise<string>>>();
  if (!existing) payloadByCatalog.set(entities, byBibliography);
  const variants = byBibliography.get(collectionCatalog) ?? new Map<string, Promise<string>>();
  byBibliography.set(collectionCatalog, variants);
  const variantKey = `${transport}:${releaseMeta?.releaseId ?? ''}:${releaseMeta?.generatedAt ?? ''}`;
  const cached = variants.get(variantKey);
  if (cached) return cached;
  const pending = (async () => {
    const [artifact, citesEdge] = await Promise.all([
      resolveHistoryGraphReleaseArtifact(entities),
      resolveCitesEdgeIndex(),
    ]);
    const payload = buildAtlasCatalogPayload(
      entities,
      artifact,
      citesEdge,
      dataSource,
      collectionCatalog,
      releaseMeta,
    );
    return JSON.stringify(
      transport === 'story-references' ? encodeCollectionCatalog(payload) : payload,
    );
  })();
  variants.set(variantKey, pending);
  pending.catch(() => variants.delete(variantKey));
  return pending;
}
