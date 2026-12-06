/**
 * The records the Archive list hands the map beside it, cut to what that map reads.
 *
 * The list lights every matching record, so whatever rides here is sent about 4,400 times in a
 * document no CDN caches. The full feature carries the record's story: 1.1 MB compressed.
 */
import type { ExploreMapFeature, ExploreMapFeatureProperties } from './build-explore-map-source';

export type ListLight = Omit<ExploreMapFeature, 'properties'> & {
  readonly properties: Pick<
    ExploreMapFeatureProperties,
    // Identity and link; the mark and its state tag; the callout's "kind · decade" line.
    'entityId' | 'href' | 'displayName' | 'precision' | 'statePostalCode' | 'kind' | 'eraBuckets'
  >;
};

export function toListLight({ type, id, geometry, properties }: ExploreMapFeature): ListLight {
  const { entityId, href, displayName, precision, statePostalCode, kind, eraBuckets } = properties;
  return {
    type,
    id,
    geometry,
    properties: {
      entityId,
      href,
      displayName,
      precision,
      kind,
      eraBuckets,
      ...(statePostalCode ? { statePostalCode } : {}),
    },
  };
}
