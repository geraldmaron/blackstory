/**
 * Server reader for the `/data` archive density summary.
 *
 * Egress: the explorer used to load the whole released search index (about 9 MB uncompressed)
 * on every cold server instance just to count records per decade and per state. The counts are
 * a few hundred bytes, so they are cached per release in Next's shared data cache. One instance
 * computes them; the others read the small summary and never touch the catalog artifacts.
 * A new release changes the cache key, so new records show up as soon as the release activates.
 */
import { cache } from 'react';
import {
  createReleaseScopedCache,
  type ReleaseMeta,
  type ReleaseScopedCache,
} from '../../lib/public-data/release-scoped-cache';
import { getPublicActiveReleaseMeta } from '../../lib/public-data/source';
import { loadRecordsCatalog } from '../../lib/records/records-catalog';
import {
  summarizeArchiveDensity,
  type ArchiveCatalogEntryLike,
  type ArchiveDensitySummary,
} from './archive-density';

/**
 * In-place corrections keep the release key, so they reach these counts only after this window.
 * A correction rarely moves a decade or state tally, and each refresh costs one catalog read.
 */
const ARCHIVE_DENSITY_REVALIDATE_SECONDS = 21_600; // 6h

const archiveDensityCache = createReleaseScopedCache<ArchiveDensitySummary>({
  kind: 'data-archive-density-v1',
  revalidateSeconds: ARCHIVE_DENSITY_REVALIDATE_SECONDS,
});

export type ArchiveDensityReaders = {
  readonly release: () => Promise<ReleaseMeta | undefined>;
  readonly catalog: () => Promise<{ readonly data: readonly ArchiveCatalogEntryLike[] }>;
  readonly cache: Pick<ReleaseScopedCache<ArchiveDensitySummary>, 'get'>;
};

export async function resolveArchiveDensity(
  readers: ArchiveDensityReaders,
): Promise<ArchiveDensitySummary> {
  const summarize = async () => summarizeArchiveDensity((await readers.catalog()).data);
  const release = await readers.release();
  // No release pointer (live projections off, or the pointer read failed): nothing to key on.
  if (!release) return summarize();
  return (await readers.cache.get(release, summarize)) ?? summarize();
}

export const loadArchiveDensity = cache(() =>
  resolveArchiveDensity({
    release: getPublicActiveReleaseMeta,
    catalog: loadRecordsCatalog,
    cache: archiveDensityCache,
  }),
);
