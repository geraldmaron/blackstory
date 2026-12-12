/**
 * Server-side Postgres readers for active-release public projections in `published.*`.
 * Maps `projection` jsonb and denormalized search columns into storage-neutral public contracts.
 */
import type {
  PublicActiveReleaseDoc,
  PublicEntityProjectionDoc,
  PublicSearchProjectionDoc,
} from '@repo/schemas';
import { mapPostgresSearchIndexRow } from './map-postgres-search-index';
import { parseActiveRelease, parseEntityProjection } from './projection-contracts';
import { queryPostgres } from './postgres-client';

/** Batch size for `entity_id = ANY($n::text[])` point reads. */
export const POSTGRES_ENTITY_BATCH_SIZE = 100;

type ActiveReleaseRow = {
  readonly release_id: string;
  readonly activated_at: Date | string;
  readonly search_index_version: string | null;
  readonly manifest_hash: string | null;
};

type ProjectionRow = {
  readonly projection: unknown;
};

type MaterializedSnapshotRow = {
  readonly payload: unknown;
};

function toIsoTimestamp(value: Date | string): string {
  if (value instanceof Date) return value.toISOString();
  return value;
}

export async function fetchActiveRelease(): Promise<PublicActiveReleaseDoc | undefined> {
  const rows = await queryPostgres<ActiveReleaseRow>(
    `SELECT release_id, activated_at, search_index_version, manifest_hash
     FROM published.active_release
     WHERE id = 'active'
     LIMIT 1`,
  );
  const row = rows[0];
  if (!row) return undefined;
  return parseActiveRelease({
    releaseId: row.release_id,
    activatedAt: toIsoTimestamp(row.activated_at),
    searchIndexVersion: row.search_index_version ?? 'unknown',
    manifestHash: row.manifest_hash ?? '0'.repeat(64),
  });
}

export async function fetchPublicEntityProjection(
  releaseId: string,
  entityId: string,
): Promise<PublicEntityProjectionDoc | undefined> {
  const rows = await queryPostgres<ProjectionRow>(
    `SELECT projection
     FROM published.release_entities
     WHERE release_id = $1 AND entity_id = $2
     LIMIT 1`,
    [releaseId, entityId],
  );
  const projection = rows[0]?.projection;
  return projection !== undefined ? parseEntityProjection(projection) : undefined;
}

/**
 * The survivor a merged-away entity id forwards to, or `undefined` when this id is simply not
 * published.
 *
 * `to_entity_id` is already the terminal survivor of any merge chain — the publisher
 * (`packages/ops-data/scripts/reconcile-absorbed-entities.ts`) resolves chains before writing —
 * so this is a point-get, never a walk, and cannot loop.
 */
export async function fetchPublicEntityRedirect(
  releaseId: string,
  fromEntityId: string,
): Promise<string | undefined> {
  const rows = await queryPostgres<{ readonly to_entity_id: string }>(
    `SELECT to_entity_id
     FROM published.release_entity_redirects
     WHERE release_id = $1 AND from_entity_id = $2
     LIMIT 1`,
    [releaseId, fromEntityId],
  );
  return rows[0]?.to_entity_id;
}

export async function listPublicEntityProjections(
  releaseId: string,
): Promise<readonly PublicEntityProjectionDoc[]> {
  const rows = await queryPostgres<ProjectionRow>(
    `SELECT projection
     FROM published.release_entities
     WHERE release_id = $1
     ORDER BY entity_id`,
    [releaseId],
  );
  const entities: PublicEntityProjectionDoc[] = [];
  for (const row of rows) {
    const parsed = parseEntityProjection(row.projection);
    if (parsed) entities.push(parsed);
  }
  return entities;
}

export async function fetchPublicEntityProjectionsByIds(
  releaseId: string,
  entityIds: readonly string[],
): Promise<readonly PublicEntityProjectionDoc[]> {
  const unique = [...new Set(entityIds.map((id) => id.trim()).filter((id) => id.length > 0))];
  if (unique.length === 0) return [];

  const entities: PublicEntityProjectionDoc[] = [];
  for (let offset = 0; offset < unique.length; offset += POSTGRES_ENTITY_BATCH_SIZE) {
    const chunk = unique.slice(offset, offset + POSTGRES_ENTITY_BATCH_SIZE);
    const rows = await queryPostgres<ProjectionRow>(
      `SELECT projection
       FROM published.release_entities
       WHERE release_id = $1 AND entity_id = ANY($2::text[])`,
      [releaseId, chunk],
    );
    for (const row of rows) {
      const parsed = parseEntityProjection(row.projection);
      if (parsed) entities.push(parsed);
    }
  }
  return entities;
}

/**
 * Slimmed batch read for 1-hop/2-hop/3-hop relationship neighbors. Strips heavy optional prose,
 * media, and provenance fields inside Postgres before transferring rows across Supavisor while
 * keeping `claims`, `related`, `summary`, and `eraBuckets` required for citation retention.
 */
export async function fetchPublicEntityNeighborProjectionsByIds(
  releaseId: string,
  entityIds: readonly string[],
): Promise<readonly PublicEntityProjectionDoc[]> {
  const unique = [...new Set(entityIds.map((id) => id.trim()).filter((id) => id.length > 0))];
  if (unique.length === 0) return [];

  const entities: PublicEntityProjectionDoc[] = [];
  for (let offset = 0; offset < unique.length; offset += POSTGRES_ENTITY_BATCH_SIZE) {
    const chunk = unique.slice(offset, offset + POSTGRES_ENTITY_BATCH_SIZE);
    const rows = await queryPostgres<ProjectionRow>(
      `SELECT (projection
         - 'historicalContext'
         - 'extendedNarrative'
         - 'impactStatement'
         - 'notabilityBasis'
         - 'notabilityLabels'
         - 'primaryImage'
         - 'location'
         - 'visit'
         - 'statusHistory'
         - 'eraProvenance'
         - 'statusProvenance'
         - 'caseReferenceAudit'
         - 'keywords') AS projection
       FROM published.release_entities
       WHERE release_id = $1 AND entity_id = ANY($2::text[])`,
      [releaseId, chunk],
    );
    for (const row of rows) {
      const parsed = parseEntityProjection(row.projection);
      if (parsed) entities.push(parsed);
    }
  }
  return entities;
}

/**
 * Narrow release read for pin photo indexes (`/atlas/photos`, `/door/photos`). Reads only rows
 * carrying `primaryImage` and strips heavy non-photo/non-sensitivity fields inside Postgres so
 * photo routes never download the full 20.5 MB `entities.json` release artifact.
 */
export async function listPublicEntityPhotoProjections(
  releaseId: string,
): Promise<readonly PublicEntityProjectionDoc[]> {
  const rows = await queryPostgres<ProjectionRow>(
    `SELECT (projection
       - 'extendedNarrative'
       - 'impactStatement'
       - 'notabilityBasis'
       - 'notabilityLabels'
       - 'location'
       - 'visit'
       - 'statusHistory'
       - 'eraProvenance'
       - 'statusProvenance'
       - 'caseReferenceAudit'
       - 'keywords'
       - 'related') AS projection
     FROM published.release_entities
     WHERE release_id = $1
       AND projection ? 'primaryImage'
     ORDER BY entity_id`,
    [releaseId],
  );
  const entities: PublicEntityProjectionDoc[] = [];
  for (const row of rows) {
    const parsed = parseEntityProjection(row.projection);
    if (parsed) entities.push(parsed);
  }
  return entities;
}

export async function listPublicSearchIndexDocs(
  releaseId: string,
): Promise<readonly PublicSearchProjectionDoc[]> {
  const rows = await queryPostgres<Parameters<typeof mapPostgresSearchIndexRow>[0]>(
    `SELECT id, release_id, entity_id, name, name_lower, aliases, topics, kind, status,
            geohash, related_count, claim_count, facets
     FROM published.search_index
     WHERE release_id = $1
     ORDER BY id`,
    [releaseId],
  );
  const docs: PublicSearchProjectionDoc[] = [];
  for (const row of rows) {
    const parsed = mapPostgresSearchIndexRow(row);
    if (parsed) docs.push(parsed);
  }
  return docs;
}

/** Reads the frozen legal snapshot documents projected into the active release. */
export async function listPublicLegalSnapshots(): Promise<readonly unknown[]> {
  const rows = await queryPostgres<MaterializedSnapshotRow>(
    `SELECT payload
     FROM published.release_legal_snapshots
     WHERE release_id = (SELECT release_id FROM published.active_release WHERE id = 'active')
     ORDER BY slug`,
  );
  return rows.map((row) => row.payload);
}

export type PublicEntityAddition = {
  readonly entityId: string;
  readonly addedAt: string;
  /** Added within the seven days before the read. */
  readonly inWeek: boolean;
};

type AdditionRow = {
  readonly entity_id: string;
  readonly created_at: Date | string;
  readonly in_week: boolean;
};

/**
 * The records that entered the live release in the seven days up to its newest one. `created_at`
 * is the day a record was first published: the publisher's upsert rewrites only `projection`.
 */
export async function listNewestPublicEntityAdditions(): Promise<readonly PublicEntityAddition[]> {
  const rows = await queryPostgres<AdditionRow>(
    `WITH live AS (
       SELECT entity_id, created_at
       FROM published.release_entities
       WHERE release_id = (SELECT release_id FROM published.active_release WHERE id = 'active')
     )
     SELECT entity_id, created_at, created_at >= now() - interval '7 days' AS in_week
     FROM live
     WHERE created_at >= (SELECT max(created_at) FROM live) - interval '7 days'`,
  );
  return rows.map((row) => ({
    entityId: row.entity_id,
    addedAt: toIsoTimestamp(row.created_at),
    inWeek: row.in_week,
  }));
}

/** Reads one materialized `publicMeta` snapshot migrated into `published.materialized_snapshots`. */
export async function fetchMaterializedSnapshot(name: string): Promise<unknown | undefined> {
  const rows = await queryPostgres<MaterializedSnapshotRow>(
    `SELECT payload
     FROM published.materialized_snapshots
     WHERE name = $1
     LIMIT 1`,
    [name],
  );
  return rows[0]?.payload;
}
