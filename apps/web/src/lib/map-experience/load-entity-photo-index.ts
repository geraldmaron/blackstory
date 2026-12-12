/**
 * Release-scoped cross-instance cache for the public pin photo index (`entityId -> PinPhotoView`).
 * Fits comfortably under Next.js's 2 MB Data Cache limit (~440 KB live), so `/atlas/photos` and
 * `/door/photos` share one cached map across every Vercel Fluid instance without downloading the
 * 20.5 MB `entities.json` release artifact.
 */
import { cache } from 'react';
import { createReleaseScopedCache } from '../public-data/release-scoped-cache';
import {
  getPublicActiveReleaseMeta,
  listPublicEntityViewsWithPrimaryImage,
} from '../public-data/source';
import { buildEntityPhotoIndex, type PinPhotoView } from './entity-photo-index';
import { getSharedPublicEntities } from './shared-map-data';

const ENTITY_PHOTO_INDEX_REVALIDATE_SECONDS = 1_800; // 30m

const entityPhotoIndexCache = createReleaseScopedCache<Readonly<Record<string, PinPhotoView>>>({
  kind: 'public-entity-photo-index-v1',
  revalidateSeconds: ENTITY_PHOTO_INDEX_REVALIDATE_SECONDS,
});

export const getCachedEntityPhotoIndex = cache(async function getCachedEntityPhotoIndex(): Promise<
  Readonly<Record<string, PinPhotoView>>
> {
  const active = await getPublicActiveReleaseMeta();
  if (active) {
    const cached = await entityPhotoIndexCache.get(active, async () => {
      const { data: entities } = await listPublicEntityViewsWithPrimaryImage();
      return buildEntityPhotoIndex(entities);
    });
    if (cached !== undefined) return cached;
  }
  const { data: entities } = await getSharedPublicEntities();
  return buildEntityPhotoIndex(entities);
});
