/**
 * Resolves one published place for `/place/{slug}`: one record, never the release-wide catalog.
 *
 * Live reads use the search index and at most one point-get (a collision address already carries
 * its id). Dependency failures propagate to the public error boundary; only a verified miss can
 * produce a not-found response. The bundled cluster is for seed mode, not a live fallback.
 */
import { cache } from 'react';
import type { PublicSearchIndexDoc } from '@repo/domain/search';
import {
  isPostgresPublicDataMisconfigured,
  isPostgresPublicDataSource,
} from '../../lib/public-data/live-policy';
import {
  getPublicActiveReleaseMeta,
  getPublicSearchIndex,
  resolvePublicEntityView,
} from '../../lib/public-data/source';
import {
  getPlaceSlugIndexSnapshot,
  resolveSlugFromPlaceSlugIndex,
  type PlaceSlugIndexSnapshot,
} from '../../lib/public-data/compact-snapshots';
import { getPublicEntity, listPublicEntities, type PublicEntityView } from '../../data/public-seed';
import {
  canStandHere,
  isPlacePageStandId,
  publicPlaceSlug,
} from '../../lib/place/public-place-path';
import {
  isResolvablePlaceSlug,
  parsePlaceAddress,
  resolvePlaceSlugFromSearchIndex,
} from '../../lib/place/place-slug';

type PlaceReaders = {
  readonly isPostgres: () => boolean;
  readonly isPostgresMisconfigured: () => boolean;
  readonly hasActiveRelease: () => Promise<boolean>;
  readonly readSlugIndex?: () => Promise<PlaceSlugIndexSnapshot | undefined>;
  readonly readIndex: () => Promise<{
    readonly data: readonly PublicSearchIndexDoc[];
  }>;
  readonly readRecord: (id: string) => Promise<{ readonly data: PublicEntityView | undefined }>;
  readonly seedById: typeof getPublicEntity;
  readonly listSeed: typeof listPublicEntities;
};

/** Dependency seam for the loader's call budget and failure behavior. */
export function createPlaceRecordLoader(readers: PlaceReaders) {
  return async (slug: string): Promise<PublicEntityView | undefined> => {
    const trimmed = slug.trim();
    if (!isResolvablePlaceSlug(trimmed)) return undefined;
    const { base, entityId } = parsePlaceAddress(trimmed);

    if (readers.isPostgres()) {
      if (readers.isPostgresMisconfigured()) {
        throw new Error('[public-data] Postgres public place reads are not configured');
      }
      // The search index establishes an active release itself. The direct-address path skips
      // the index; establish that release explicitly so an absent pointer isn't a record miss.
      if (entityId && !(await readers.hasActiveRelease())) {
        throw new Error('[public-data] Active release is unavailable for public place reads');
      }
      let id = entityId;
      if (!id && readers.readSlugIndex) {
        const slugSnapshot = await readers.readSlugIndex();
        if (slugSnapshot) {
          id = resolveSlugFromPlaceSlugIndex(slugSnapshot, base);
        } else {
          id = resolvePlaceSlugFromSearchIndex((await readers.readIndex()).data, base);
        }
      } else if (!id) {
        id = resolvePlaceSlugFromSearchIndex((await readers.readIndex()).data, base);
      }
      if (!id) return undefined;
      const { data } = await readers.readRecord(id);
      return data && canStandHere(data) ? data : undefined;
    }

    if (entityId) {
      const seeded = readers.seedById(entityId);
      return seeded && canStandHere(seeded) ? seeded : undefined;
    }
    const seeded = readers
      .listSeed()
      .filter((entity) => canStandHere(entity) && publicPlaceSlug(entity.displayName) === base);
    return seeded.find((entity) => isPlacePageStandId(entity.id)) ?? seeded[0];
  };
}

/** Memoize per request: the not-found gate, metadata, and page share one result. */
export const loadPlaceRecord = cache(
  createPlaceRecordLoader({
    isPostgres: isPostgresPublicDataSource,
    isPostgresMisconfigured: isPostgresPublicDataMisconfigured,
    hasActiveRelease: async () => (await getPublicActiveReleaseMeta()) !== undefined,
    readSlugIndex: getPlaceSlugIndexSnapshot,
    readIndex: getPublicSearchIndex,
    readRecord: resolvePublicEntityView,
    seedById: getPublicEntity,
    listSeed: listPublicEntities,
  }),
);
