/**
 * Release-scoped public read cache: process memory with TTL, single-flight loading, then the
 * shared Next data cache. In-place corrections under an unchanged release pointer become
 * visible after cache expiry. Values above Next's size limit remain in process memory;
 * undefined results are not cached.
 */
import { unstable_cache } from 'next/cache';
import {
  createLiveCatalogMemoryCache,
  createSingleFlight,
  isOversizedLiveCatalogSentinel,
  liveCatalogCacheKey,
  nextDataCacheValueForCatalog,
  type LiveCatalogMemoryCache,
} from './live-catalog-cache';

/** Default cross-request window for release-scoped reads (seconds). */
export const RELEASE_SCOPED_REVALIDATE_SECONDS = 1_800; // 30m

export type ReleaseMeta = {
  readonly releaseId: string;
  readonly activatedAt: string;
};

/** The shape of `unstable_cache` this module needs; injected in tests. */
export type NextCacheLike = <T>(
  fn: () => Promise<T>,
  keyParts: readonly string[],
  options: { readonly revalidate: number },
) => () => Promise<T>;

export type ReleaseScopedCacheOptions<T> = {
  /** Cache key prefix. Bump it (e.g. `-v2`) when the cached shape changes. */
  readonly kind: string;
  /** Cross-request TTL, seconds. Defaults to 30 minutes. */
  readonly revalidateSeconds?: number;
  /** Test seams. Production callers never pass these. */
  readonly deps?: {
    readonly nextCache?: NextCacheLike;
    readonly memory?: LiveCatalogMemoryCache<T>;
  };
};

export type ReleaseScopedCache<T> = {
  /**
   * Resolve the value for `release`. Memory, then single-flight, then Next's data cache, then
   * `load`. Returns `undefined` when `load` does.
   */
  readonly get: (
    release: ReleaseMeta,
    load: () => Promise<T | undefined>,
  ) => Promise<T | undefined>;
  /** Read existing memory without joining or starting any load. */
  readonly peek: (release: ReleaseMeta) => T | undefined;
  /** Test seam: drop every in-process entry. */
  readonly clearMemory: () => void;
};

export function createReleaseScopedCache<T>(
  options: ReleaseScopedCacheOptions<T>,
): ReleaseScopedCache<T> {
  const revalidate = options.revalidateSeconds ?? RELEASE_SCOPED_REVALIDATE_SECONDS;
  const nextCache: NextCacheLike = options.deps?.nextCache ?? (unstable_cache as NextCacheLike);
  const memory =
    options.deps?.memory ?? createLiveCatalogMemoryCache<T>({ defaultTtlMs: revalidate * 1000 });
  const singleFlight = createSingleFlight();

  async function loadAndCache(
    memKey: string,
    release: ReleaseMeta,
    load: () => Promise<T | undefined>,
  ): Promise<T | undefined> {
    // A load that completed while this caller queued behind the single-flight key has already
    // populated memory.
    const raced = memory.get(memKey);
    if (raced !== undefined) return raced;

    const fromNext = await nextCache(
      async () => {
        const loaded = await load();
        if (loaded === undefined) return undefined;
        const forNext = nextDataCacheValueForCatalog(loaded);
        if (isOversizedLiveCatalogSentinel(forNext)) {
          // Too big for Next's data cache: this instance keeps the real value in memory and Next
          // remembers only that it was too big, so later instances skip the doomed SET.
          memory.set(memKey, loaded);
        }
        return forNext;
      },
      [options.kind, release.releaseId, release.activatedAt],
      { revalidate },
    )();

    if (isOversizedLiveCatalogSentinel(fromNext)) {
      // Another instance found it oversized; this one has to load for itself.
      const afterFactory = memory.get(memKey);
      if (afterFactory !== undefined) return afterFactory;
      const loaded = await load();
      if (loaded !== undefined) memory.set(memKey, loaded);
      return loaded;
    }

    if (fromNext !== undefined) memory.set(memKey, fromNext as T);
    return fromNext as T | undefined;
  }

  return {
    get(release, load) {
      const memKey = liveCatalogCacheKey(options.kind, release.releaseId, release.activatedAt);
      const hit = memory.get(memKey);
      if (hit !== undefined) return Promise.resolve(hit);
      return singleFlight(memKey, () => loadAndCache(memKey, release, load));
    },
    peek(release) {
      return memory.get(liveCatalogCacheKey(options.kind, release.releaseId, release.activatedAt));
    },
    clearMemory() {
      memory.clear();
    },
  };
}
