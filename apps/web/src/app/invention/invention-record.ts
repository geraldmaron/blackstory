/**
 * Resolves one published record for `/invention/{slug}` through the compact `placeSlugIndex`
 * snapshot (falling back to the search index only when absent), then a point-get. Shared by the
 * page and its 404 gate so both ask the same question once per request.
 */
import { cache } from 'react';
import {
  isResolvablePlaceSlug,
  parsePlaceAddress,
  resolvePlaceSlugFromSearchIndex,
} from '../../lib/place/place-slug';
import {
  getPlaceSlugIndexSnapshot,
  resolveSlugFromPlaceSlugIndex,
} from '../../lib/public-data/compact-snapshots';
import { getPublicSearchIndex, resolvePublicEntityView } from '../../lib/public-data/source';

/** Resolve a public invention slug to its release entity, or nothing. */
export const loadInventionRecord = cache(async (slug: string) => {
  if (!isResolvablePlaceSlug(slug)) return undefined;
  const { base, entityId } = parsePlaceAddress(slug);
  let id = entityId;
  if (!id) {
    const slugSnapshot = await getPlaceSlugIndexSnapshot();
    if (slugSnapshot) {
      id = resolveSlugFromPlaceSlugIndex(slugSnapshot, base);
    } else {
      const index = await getPublicSearchIndex();
      id = resolvePlaceSlugFromSearchIndex(index.data, slug);
    }
  }
  if (id === undefined) return undefined;
  return (await resolvePublicEntityView(id)).data ?? undefined;
});
