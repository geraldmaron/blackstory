/**
 * Release-scoped point-read loader for content-addressed relational evidence exhibits
 * (`published.release_evidence_exhibits JOIN published.evidence_artifact_blobs`).
 *
 * Each exhibit blob is capped at <= 256,000 uncompressed UTF-8 bytes (~7x below Next.js's
 * 1.8 MB `unstable_cache` ceiling) and keyed by `(releaseId, slug)` so rollback from Release B
 * to Release A restores the exact content-addressed exhibit blob without re-scanning full tables.
 * Falls back cleanly to `@repo/domain`'s verified direct-federal fixtures when offline or before
 * an exhibit slug is frozen into the active database release.
 */
import {
  COCAINE_SENTENCING_EXHIBIT_FIXTURE,
  COCAINE_SENTENCING_EXHIBIT_SLUG,
  GREAT_MIGRATION_EXHIBIT_FIXTURE,
  GREAT_MIGRATION_EXHIBIT_SLUG,
  MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES,
  isFrozenEvidenceExhibit,
  type CocaineSentencingExhibitPayload,
  type FrozenEvidenceExhibit,
  type GreatMigrationExhibitPayload,
} from '@repo/domain/statistics';
import { queryPostgres, resolvePostgresConnectionString } from './postgres-client';
import {
  createReleaseScopedCache,
  type NextCacheLike,
  type ReleaseMeta,
  type ReleaseScopedCache,
} from './release-scoped-cache';
import { getPublicActiveReleaseMeta } from './source';

export type EvidenceExhibitPointRow = {
  readonly exhibit_id: string;
  readonly slug: string;
  readonly theme_id: string;
  readonly content_hash: string;
  readonly payload: unknown;
  readonly uncompressed_bytes: number;
};

/**
 * Exact point-read SQL watched by `packages/ops-data/scripts/check-public-read-egress.ts`
 * (`release_evidence_exhibit_point_read`). Keep the SELECT list and JOIN prefix stable.
 */
export const RELEASE_EVIDENCE_EXHIBIT_POINT_SQL = `SELECT ptr.exhibit_id, ptr.slug, ptr.theme_id, ptr.content_hash, blob.payload, blob.uncompressed_bytes
FROM published.release_evidence_exhibits ptr
JOIN published.evidence_artifact_blobs blob ON blob.content_hash = ptr.content_hash
WHERE ptr.release_id = $1 AND ptr.slug = $2
LIMIT 1`;

export type EvidenceExhibitLoaderDeps = {
  readonly hasConnection?: () => boolean;
  readonly getReleaseMeta?: () => Promise<ReleaseMeta | undefined>;
  readonly queryRow?: (
    releaseId: string,
    slug: string,
  ) => Promise<EvidenceExhibitPointRow | undefined>;
  readonly nextCache?: NextCacheLike;
};

async function queryReleaseEvidenceExhibitRow(
  releaseId: string,
  slug: string,
): Promise<EvidenceExhibitPointRow | undefined> {
  if (!resolvePostgresConnectionString()) return undefined;
  try {
    const rows = await queryPostgres<EvidenceExhibitPointRow>(RELEASE_EVIDENCE_EXHIBIT_POINT_SQL, [
      releaseId,
      slug,
    ]);
    return rows[0];
  } catch {
    return undefined;
  }
}

export function createReleaseEvidenceExhibitLoader(deps: EvidenceExhibitLoaderDeps = {}) {
  const cachesBySlug = new Map<string, ReleaseScopedCache<FrozenEvidenceExhibit<unknown>>>();

  function cacheForSlug(slug: string): ReleaseScopedCache<FrozenEvidenceExhibit<unknown>> {
    const existing = cachesBySlug.get(slug);
    if (existing) return existing;
    const created = createReleaseScopedCache<FrozenEvidenceExhibit<unknown>>({
      kind: `public-evidence-exhibit-${slug}`,
      revalidateSeconds: 1_800,
      ...(deps.nextCache ? { deps: { nextCache: deps.nextCache } } : {}),
    });
    cachesBySlug.set(slug, created);
    return created;
  }

  async function loadBySlug<TPayload>(
    slug: string,
    fallback: FrozenEvidenceExhibit<TPayload>,
  ): Promise<FrozenEvidenceExhibit<TPayload>> {
    const hasConnection = deps.hasConnection ?? (() => Boolean(resolvePostgresConnectionString()));
    if (!hasConnection()) return fallback;

    const readRelease = deps.getReleaseMeta ?? getPublicActiveReleaseMeta;
    const release = await readRelease().catch(() => undefined);
    if (!release) return fallback;

    const queryRow = deps.queryRow ?? queryReleaseEvidenceExhibitRow;
    const cached = await cacheForSlug(slug).get(release, async () => {
      const row = await queryRow(release.releaseId, slug);
      if (!row) return undefined;
      if (
        !Number.isFinite(row.uncompressed_bytes) ||
        row.uncompressed_bytes <= 0 ||
        row.uncompressed_bytes > MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES
      ) {
        return undefined;
      }
      if (!isFrozenEvidenceExhibit<TPayload>(row.payload, slug)) {
        return undefined;
      }
      if (row.payload.contentHash !== row.content_hash) {
        return undefined;
      }
      return {
        ...row.payload,
        servedFrom: 'postgres',
      };
    });

    return (cached as FrozenEvidenceExhibit<TPayload> | undefined) ?? fallback;
  }

  return {
    loadBySlug,
    loadGreatMigrationExhibit(): Promise<FrozenEvidenceExhibit<GreatMigrationExhibitPayload>> {
      return loadBySlug(GREAT_MIGRATION_EXHIBIT_SLUG, GREAT_MIGRATION_EXHIBIT_FIXTURE);
    },
    loadCocaineSentencingExhibit(): Promise<
      FrozenEvidenceExhibit<CocaineSentencingExhibitPayload>
    > {
      return loadBySlug(COCAINE_SENTENCING_EXHIBIT_SLUG, COCAINE_SENTENCING_EXHIBIT_FIXTURE);
    },
    clearMemory(): void {
      for (const cache of cachesBySlug.values()) {
        cache.clearMemory();
      }
    },
  };
}

const defaultEvidenceExhibitLoader = createReleaseEvidenceExhibitLoader();

export type RelationalEvidenceExhibitsBundle = {
  readonly greatMigration: FrozenEvidenceExhibit<GreatMigrationExhibitPayload>;
  readonly cocaineSentencing: FrozenEvidenceExhibit<CocaineSentencingExhibitPayload>;
};

export async function loadRelationalEvidenceExhibits(): Promise<RelationalEvidenceExhibitsBundle> {
  const [greatMigration, cocaineSentencing] = await Promise.all([
    defaultEvidenceExhibitLoader.loadGreatMigrationExhibit(),
    defaultEvidenceExhibitLoader.loadCocaineSentencingExhibit(),
  ]);
  return { greatMigration, cocaineSentencing };
}
