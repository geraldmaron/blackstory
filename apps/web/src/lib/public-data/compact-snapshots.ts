/**
 * Readers for compact release-bound snapshots in `published.materialized_snapshots` that fit well
 * under Next.js's 2 MB `unstable_cache` ceiling so record detail pages (`/place/[slug]`,
 * `/invention/[slug]`, `/entity/[id]`) and summary pages (`/about`, `/data`) do not download the
 * 9.2 MB `search-index.json` or 20.5 MB `entities.json` artifacts on every cold Fluid instance.
 *
 * Every snapshot carries `releaseId` and is ignored when its `releaseId` does not match the
 * active release pointer — callers then fall back cleanly to the full search index.
 */
import { cache } from 'react';
import { fetchMaterializedSnapshot } from './materialized-snapshots';
import { getPublicActiveReleaseMeta } from './source';

export const PLACE_SLUG_INDEX_SNAPSHOT_NAME = 'placeSlugIndex';
export const ARCHIVE_SUMMARY_SNAPSHOT_NAME = 'archiveSummary';

export type PlaceSlugIndexSnapshot = {
  readonly releaseId: string;
  readonly generatedAt: string;
  /** Base slug -> resolved primary entityId (current names beat aliases; ties follow comparePlaceCandidates). */
  readonly slugToId: Readonly<Record<string, string>>;
  /** Base slugs shared by more than one published record (need `--{id}` disambiguation). */
  readonly collidingSlugs: readonly string[];
};

export type ArchiveSummarySnapshot = {
  readonly releaseId: string;
  readonly generatedAt: string;
  readonly totalAll: number;
  /** Published record count per uppercase 2-letter US state/territory code. */
  readonly byState: Readonly<Record<string, number>>;
  /** Published record count per decade start year ("1790".."2020"). */
  readonly byDecade: Readonly<Record<string, number>>;
};

export function isPlaceSlugIndexSnapshot(value: unknown): value is PlaceSlugIndexSnapshot {
  if (value === null || typeof value !== 'object') return false;
  const candidate = value as PlaceSlugIndexSnapshot;
  return (
    typeof candidate.releaseId === 'string' &&
    typeof candidate.generatedAt === 'string' &&
    candidate.slugToId !== null &&
    typeof candidate.slugToId === 'object' &&
    !Array.isArray(candidate.slugToId) &&
    Array.isArray(candidate.collidingSlugs)
  );
}

export function isArchiveSummarySnapshot(value: unknown): value is ArchiveSummarySnapshot {
  if (value === null || typeof value !== 'object') return false;
  const candidate = value as ArchiveSummarySnapshot;
  return (
    typeof candidate.releaseId === 'string' &&
    typeof candidate.generatedAt === 'string' &&
    typeof candidate.totalAll === 'number' &&
    Number.isFinite(candidate.totalAll) &&
    candidate.byState !== null &&
    typeof candidate.byState === 'object' &&
    !Array.isArray(candidate.byState) &&
    candidate.byDecade !== null &&
    typeof candidate.byDecade === 'object' &&
    !Array.isArray(candidate.byDecade)
  );
}

/** Resolve a bare place/invention slug from a verified compact `placeSlugIndex` snapshot. */
export function resolveSlugFromPlaceSlugIndex(
  snapshot: PlaceSlugIndexSnapshot,
  baseSlug: string,
): string | undefined {
  return Object.hasOwn(snapshot.slugToId, baseSlug) ? snapshot.slugToId[baseSlug] : undefined;
}

/** Convert a snapshot's `collidingSlugs` list into the collision-count map `publicRecordHref` expects. */
export function collisionMapFromPlaceSlugIndex(
  snapshot: PlaceSlugIndexSnapshot,
): ReadonlyMap<string, number> {
  return new Map(snapshot.collidingSlugs.map((slug) => [slug, 2] as const));
}

export const getPlaceSlugIndexSnapshot = cache(
  async (): Promise<PlaceSlugIndexSnapshot | undefined> => {
    try {
      const active = await getPublicActiveReleaseMeta();
      if (!active) return undefined;
      const payload = await fetchMaterializedSnapshot(PLACE_SLUG_INDEX_SNAPSHOT_NAME);
      if (isPlaceSlugIndexSnapshot(payload) && payload.releaseId === active.releaseId) {
        return payload;
      }
    } catch {
      // Fall back to full search index.
    }
    return undefined;
  },
);

export const getArchiveSummarySnapshot = cache(
  async (): Promise<ArchiveSummarySnapshot | undefined> => {
    try {
      const active = await getPublicActiveReleaseMeta();
      if (!active) return undefined;
      const payload = await fetchMaterializedSnapshot(ARCHIVE_SUMMARY_SNAPSHOT_NAME);
      if (isArchiveSummarySnapshot(payload) && payload.releaseId === active.releaseId) {
        return payload;
      }
    } catch {
      // Fall back to full catalog / search index.
    }
    return undefined;
  },
);
