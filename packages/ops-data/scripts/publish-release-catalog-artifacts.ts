/**
 * Publishes active-release entities and search artifacts to Supabase Storage. Skip clean
 * watermarks and unchanged content hashes. Capture dirty_at before reads and advance
 * published_at only through that captured point so concurrent writes remain pending. Retries
 * must preserve upload success/failure accurately. Runs explicitly; no schedule is installed.
 */
import pg from 'pg';
import {
  mapPostgresSearchIndexRow,
  type PublicSearchIndexRow,
  type PublicSearchProjectionDoc,
} from '@repo/schemas';
import { sha256Json, type JsonValue } from '@repo/domain';
import { buildReleaseCatalogArtifacts } from '../src/records/release-artifacts.ts';
import {
  ARCHIVE_SUMMARY_SNAPSHOT_NAME,
  buildArchiveSummarySnapshot,
  buildPlaceSlugIndexSnapshot,
  PLACE_SLUG_INDEX_SNAPSHOT_NAME,
} from './lib/compact-catalog-snapshots.ts';
import { normalizePgConnectionString } from './lib/pg-connection.ts';
import { resolveR2UploadConfig, uploadArtifactToR2 } from './lib/r2-artifact-upload.ts';
import { shouldSkipPublish } from './lib/release-catalog-publish-decision.ts';
import {
  publishArtifactWithRetry,
  uploadArtifactJson,
} from './lib/release-catalog-publish-upload.ts';

const PUBLIC_MEDIA_BUCKET = process.env.APP_PUBLIC_MEDIA_BUCKET?.trim() || 'public-media';

/**
 * Bounded shared TTL (30m) aligned with `RELEASE_CATALOG_REVALIDATE_SECONDS` in `apps/web`.
 * Because in-place corrections overwrite the same release URL (`public/releases/{releaseId}/...`),
 * a 1-year `s-maxage` would leave R2/Cloudflare CDN serving stale bytes after a correction until
 * manually purged. 30m `s-maxage` + 1h `stale-while-revalidate` absorbs bursts while bounding
 * same-release correction lag without requiring an external CDN purge credential.
 */
const PUBLIC_ARTIFACT_CACHE_CONTROL =
  'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600';

type WatermarkRow = {
  readonly dirty_at: Date | null;
  readonly published_at: Date | null;
  readonly published_entities_hash: string | null;
  readonly published_search_index_hash: string | null;
};

function requireEnv(...names: readonly string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  throw new Error(`Missing required env: ${names.join(' or ')}`);
}

async function persistEntitiesHash(client: pg.Client, hash: string): Promise<void> {
  await client.query(
    `UPDATE published.release_catalog_publish_watermark
     SET published_entities_hash = $1
     WHERE id = 'catalog'`,
    [hash],
  );
}

async function persistSearchIndexHash(client: pg.Client, hash: string): Promise<void> {
  await client.query(
    `UPDATE published.release_catalog_publish_watermark
     SET published_search_index_hash = $1
     WHERE id = 'catalog'`,
    [hash],
  );
}

async function upsertMaterializedSnapshot(
  client: pg.Client,
  name: string,
  payload: unknown,
): Promise<number> {
  const serialized = JSON.stringify(payload);
  await client.query(
    `INSERT INTO published.materialized_snapshots (name, payload, updated_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (name) DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()`,
    [name, serialized],
  );
  return Buffer.byteLength(serialized, 'utf8');
}

async function main(): Promise<void> {
  const dryRun = process.env.DRY_RUN === '1';
  const force = process.env.FORCE === '1';
  const snapshotsOnly = process.env.SNAPSHOTS_ONLY === '1';
  const rawConnection = requireEnv('DATABASE_URL', 'APP_DATABASE_URL');
  const { connectionString, ssl } = normalizePgConnectionString(rawConnection);
  const client = new pg.Client({ connectionString, ...(ssl ? { ssl } : {}) });
  // Two runs at once let the older one upload its bytes last and move published_at back.
  // The lock lives in an open transaction on its own connection, so it holds through a
  // transaction-mode pooler and ends with the run, however the run ends.
  const lockClient = new pg.Client({ connectionString, ...(ssl ? { ssl } : {}) });
  await client.connect();
  await lockClient.connect();
  try {
    await lockClient.query('BEGIN');
    const lock = await lockClient.query<{ readonly locked: boolean }>(
      "SELECT pg_try_advisory_xact_lock(hashtextextended('release-catalog-publish', 0)) AS locked",
    );
    if (!lock.rows[0]?.locked) {
      throw new Error(
        'Another catalog publish is running. Rerun after it finishes, so writes it missed are published.',
      );
    }

    // Capture the watermark BEFORE any expensive read. A write landing after this point stays
    // flagged dirty (see the race-safety note at the top of the file) and is caught next run.
    const watermark = await client.query<WatermarkRow>(
      `SELECT dirty_at, published_at, published_entities_hash, published_search_index_hash
       FROM published.release_catalog_publish_watermark WHERE id = 'catalog' LIMIT 1`,
    );
    const dirtyAt = watermark.rows[0]?.dirty_at ?? null;
    const publishedAt = watermark.rows[0]?.published_at ?? null;

    if (!snapshotsOnly && shouldSkipPublish({ dryRun, force, dirtyAt, publishedAt })) {
      console.log(
        `up to date (dirty_at=${dirtyAt?.toISOString()} <= published_at=${publishedAt?.toISOString()}) — skipping`,
      );
      return;
    }

    const active = await client.query<{ release_id: string; activated_at: Date }>(
      `SELECT release_id, activated_at FROM published.active_release WHERE id = 'active' LIMIT 1`,
    );
    const releaseId = active.rows[0]?.release_id;
    if (!releaseId) throw new Error('no active release found in published.active_release');

    const searchRows = await client.query<PublicSearchIndexRow>(
      `SELECT id, release_id, entity_id, name, name_lower, aliases, topics, kind, status,
              geohash, related_count, claim_count, facets
       FROM published.search_index WHERE release_id = $1 ORDER BY id`,
      [releaseId],
    );

    const parsedSearchDocs: PublicSearchProjectionDoc[] = [];
    const searchDocs: JsonValue[] = [];
    let droppedSearchRows = 0;
    for (const row of searchRows.rows) {
      const mapped = mapPostgresSearchIndexRow(row);
      if (mapped) {
        parsedSearchDocs.push(mapped);
        searchDocs.push(mapped as unknown as JsonValue);
      } else {
        droppedSearchRows += 1;
      }
    }

    const generatedAt = new Date().toISOString();
    const placeSlugIndex = buildPlaceSlugIndexSnapshot({
      releaseId,
      generatedAt,
      searchDocs: parsedSearchDocs,
    });
    const archiveSummary = buildArchiveSummarySnapshot({
      releaseId,
      generatedAt,
      searchDocs: parsedSearchDocs,
    });

    if (snapshotsOnly) {
      const slugBytes = Buffer.byteLength(JSON.stringify(placeSlugIndex), 'utf8');
      const summaryBytes = Buffer.byteLength(JSON.stringify(archiveSummary), 'utf8');
      console.log(
        `release ${releaseId}: placeSlugIndex=${Object.keys(placeSlugIndex.slugToId).length} slugs ` +
          `(${(slugBytes / 1024).toFixed(1)}KB), archiveSummary=${archiveSummary.totalAll} records ` +
          `(${(summaryBytes / 1024).toFixed(1)}KB)`,
      );
      if (dryRun) {
        console.log('DRY_RUN=1 — skipping materialized snapshot upserts');
        return;
      }
      await upsertMaterializedSnapshot(client, PLACE_SLUG_INDEX_SNAPSHOT_NAME, placeSlugIndex);
      await upsertMaterializedSnapshot(client, ARCHIVE_SUMMARY_SNAPSHOT_NAME, archiveSummary);
      console.log('updated placeSlugIndex and archiveSummary in published.materialized_snapshots');
      return;
    }

    const projections = await client.query<{ projection: JsonValue }>(
      `SELECT projection FROM published.release_entities WHERE release_id = $1 ORDER BY entity_id`,
      [releaseId],
    );

    const artifacts = buildReleaseCatalogArtifacts({
      releaseId,
      generatedAt,
      projections: projections.rows.map((row) => row.projection),
      searchDocs,
    });

    const entitiesBody = `${JSON.stringify(artifacts.entitiesList)}\n`;
    const searchBody = `${JSON.stringify(artifacts.searchIndex)}\n`;
    console.log(
      `release ${releaseId}: ${artifacts.entitiesList.entityCount} entities ` +
        `(${(entitiesBody.length / 1e6).toFixed(1)}MB), ${artifacts.searchIndex.docCount} search docs ` +
        `(${(searchBody.length / 1e6).toFixed(1)}MB), ${droppedSearchRows} unmappable search rows dropped`,
    );
    if (dryRun) {
      console.log('DRY_RUN=1 — skipping upload and watermark update');
      return;
    }

    // Content-only hashes, deliberately NOT artifacts.entitiesListHash / searchIndexHash —
    // those hash the full artifact object including generatedAt, a fresh timestamp on every
    // run, so they can never match run-to-run even when the underlying data is identical.
    // Hashing just the entities/docs arrays is what actually answers "did the content change".
    const newEntitiesHash = sha256Json(
      projections.rows.map((row) => row.projection) as unknown as JsonValue,
    ).digest;
    const newSearchHash = sha256Json(searchDocs as unknown as JsonValue).digest;
    const prevEntitiesHash = watermark.rows[0]?.published_entities_hash ?? null;
    const prevSearchHash = watermark.rows[0]?.published_search_index_hash ?? null;

    const r2Config = resolveR2UploadConfig(process.env, PUBLIC_ARTIFACT_CACHE_CONTROL);
    let publicBase: string;
    let uploadArtifact: (objectPath: string, body: string) => Promise<void>;
    if (r2Config) {
      publicBase = r2Config.publicBaseUrl;
      uploadArtifact = (objectPath, body) => uploadArtifactToR2(objectPath, body, r2Config);
      console.log(`artifact destination: Cloudflare R2 (${r2Config.bucket} -> ${publicBase})`);
    } else {
      const base = requireEnv('SUPABASE_URL').replace(/\/+$/, '');
      publicBase = `${base}/storage/v1/object/public/${PUBLIC_MEDIA_BUCKET}`;
      const uploadConfig = {
        supabaseUrl: base,
        secretKey: requireEnv('SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY'),
        bucket: PUBLIC_MEDIA_BUCKET,
        cacheControl: PUBLIC_ARTIFACT_CACHE_CONTROL,
      };
      uploadArtifact = (objectPath, body) => uploadArtifactJson(objectPath, body, uploadConfig);
      console.log(
        `artifact destination: Supabase Storage (${PUBLIC_MEDIA_BUCKET} -> ${publicBase})`,
      );
    }

    // Each artifact is retried with backoff and, only on actual success, immediately persists
    // its OWN published-hash column (see lib/release-catalog-publish-upload.ts). A rejection
    // here — retries exhausted — propagates straight to main().catch below and skips the
    // published_at UPDATE entirely, so a half-completed publish can never look "done": the next
    // run's hash comparison will skip whichever artifact already succeeded and retry only the
    // one that actually failed.
    const entitiesResult = await publishArtifactWithRetry(
      {
        objectPath: artifacts.entitiesListPath,
        body: entitiesBody,
        newHash: newEntitiesHash,
        previousHash: prevEntitiesHash,
        force,
      },
      {
        upload: uploadArtifact,
        persistHash: (hash) => persistEntitiesHash(client, hash),
      },
    );
    console.log(
      entitiesResult.uploaded
        ? `uploaded ${publicBase}/${artifacts.entitiesListPath}`
        : `entities.json unchanged (hash match) — upload skipped`,
    );

    const searchResult = await publishArtifactWithRetry(
      {
        objectPath: artifacts.searchIndexPath,
        body: searchBody,
        newHash: newSearchHash,
        previousHash: prevSearchHash,
        force,
      },
      {
        upload: uploadArtifact,
        persistHash: (hash) => persistSearchIndexHash(client, hash),
      },
    );
    console.log(
      searchResult.uploaded
        ? `uploaded ${publicBase}/${artifacts.searchIndexPath}`
        : `search-index.json unchanged (hash match) — upload skipped`,
    );

    const slugBytes = await upsertMaterializedSnapshot(
      client,
      PLACE_SLUG_INDEX_SNAPSHOT_NAME,
      placeSlugIndex,
    );
    const summaryBytes = await upsertMaterializedSnapshot(
      client,
      ARCHIVE_SUMMARY_SNAPSHOT_NAME,
      archiveSummary,
    );
    console.log(
      `materialized snapshots updated: ${PLACE_SLUG_INDEX_SNAPSHOT_NAME} (${(slugBytes / 1024).toFixed(1)}KB), ` +
        `${ARCHIVE_SUMMARY_SNAPSHOT_NAME} (${(summaryBytes / 1024).toFixed(1)}KB)`,
    );

    // Only reached once BOTH artifacts are confirmed current. Advance published_at to the
    // dirty_at we captured at the START of this run, not "now" — a write that landed mid-run
    // (after we snapshotted the watermark) must stay dirty so the next run picks it up, rather
    // than being masked because "now" had already moved past it.
    // Throws if the lock connection dropped mid-run, rather than advancing an unguarded watermark.
    await lockClient.query('SELECT 1');
    await client.query(
      `UPDATE published.release_catalog_publish_watermark
       SET published_at = COALESCE($1::timestamptz, now())
       WHERE id = 'catalog'`,
      [dirtyAt ? dirtyAt.toISOString() : null],
    );

    console.log(`consumer env: APP_PUBLIC_RELEASE_ARTIFACT_BASE_URL=${publicBase}`);
  } finally {
    await client.end();
    // Ending the connection ends its transaction, which releases the lock.
    await lockClient.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
