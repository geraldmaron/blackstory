/**
 * Build and upsert `dataPageIndicatorSeries` into `published.materialized_snapshots`.
 * Materializes the `/data` and `/sources` indicator bundle from `reference.statistical_observations`
 * so public requests perform a single cached point-get instead of repeatedly scanning ~2,000 rows.
 *
 * Usage (repo root):
 *   # Dry-run (prints metric count and target snapshot name)
 *   node --conditions development --import tsx \
 *     packages/ops-data/scripts/build-data-page-indicators-snapshot.ts
 *
 *   # Apply to Postgres
 *   DRY_RUN=0 BUILD_DATA_INDICATORS_APPLY=1 DATABASE_URL=postgresql://... \
 *     node --conditions development --import tsx \
 *     packages/ops-data/scripts/build-data-page-indicators-snapshot.ts
 */
import { sha256Json, type JsonValue } from '@repo/domain';
import {
  DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
  DATA_PAGE_METRIC_IDS,
  isDataPageIndicatorBundle,
  mergeDataPageIndicatorBundle,
  type DataPageIndicatorBundle,
  type DataPageObservationRow,
} from '@repo/domain/statistics/data-page-series';
import pg from 'pg';
import { normalizePgConnectionString } from './lib/pg-connection.ts';

export const DATA_PAGE_INDICATOR_SNAPSHOT_NAME = 'dataPageIndicatorSeries';

type ObservationRow = {
  readonly metric_id: string;
  readonly jurisdiction_id: string;
  readonly reference_period: string;
  readonly estimate: number | string;
  readonly source: string;
  readonly source_url: string;
};

export type MaterializedIndicatorBundleSnapshot = DataPageIndicatorBundle & {
  readonly contentHash: string;
};

export async function buildDataPageIndicatorsSnapshot(
  pool: pg.Pool,
  now: () => string = () => new Date().toISOString(),
): Promise<{ readonly snapshot: MaterializedIndicatorBundleSnapshot; readonly rowCount: number }> {
  const result = await pool.query<ObservationRow>(
    `SELECT metric_id, jurisdiction_id, reference_period, estimate, source, source_url
     FROM reference.statistical_observations
     WHERE metric_id = ANY($1::text[])
     ORDER BY reference_period, jurisdiction_id`,
    [[...DATA_PAGE_METRIC_IDS]],
  );

  const observations: DataPageObservationRow[] = result.rows.map((row) => ({
    metricId: row.metric_id,
    jurisdictionId: row.jurisdiction_id,
    referencePeriod: row.reference_period,
    estimate: Number(row.estimate),
    source: row.source,
    sourceUrl: row.source_url,
  }));

  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, observations);
  if (!isDataPageIndicatorBundle(merged)) {
    throw new Error('Merged indicator bundle failed validation');
  }

  const { generatedAt: _ignoredGeneratedAt, ...stableContent } = merged;
  const contentHash = sha256Json(stableContent as unknown as JsonValue).digest;
  return {
    rowCount: observations.length,
    snapshot: {
      ...merged,
      generatedAt: now(),
      contentHash,
    },
  };
}

export async function writeDataPageIndicatorsSnapshot(
  pool: pg.Pool,
  snapshot: MaterializedIndicatorBundleSnapshot,
): Promise<'created' | 'updated' | 'unchanged'> {
  const existing = await pool.query<{ payload: { contentHash?: string } }>(
    `SELECT payload FROM published.materialized_snapshots WHERE name = $1 LIMIT 1`,
    [DATA_PAGE_INDICATOR_SNAPSHOT_NAME],
  );
  const prior = existing.rows[0]?.payload;
  if (prior?.contentHash === snapshot.contentHash) {
    return 'unchanged';
  }
  await pool.query(
    `INSERT INTO published.materialized_snapshots (name, payload, updated_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (name) DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()`,
    [DATA_PAGE_INDICATOR_SNAPSHOT_NAME, JSON.stringify(snapshot)],
  );
  return prior ? 'updated' : 'created';
}

async function main(): Promise<void> {
  const apply = process.env.BUILD_DATA_INDICATORS_APPLY === '1' && process.env.DRY_RUN !== '1';
  const databaseUrl = process.env.DATABASE_URL?.trim() || process.env.APP_DATABASE_URL?.trim();

  if (apply && !databaseUrl) {
    throw new Error('DATABASE_URL (or APP_DATABASE_URL) required for apply mode');
  }

  if (!apply) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          dryRun: true,
          snapshotName: DATA_PAGE_INDICATOR_SNAPSHOT_NAME,
          metricCount: DATA_PAGE_METRIC_IDS.length,
          note: 'Set BUILD_DATA_INDICATORS_APPLY=1 DRY_RUN=0 DATABASE_URL=… to query Postgres and upsert.',
        },
        null,
        2,
      ),
    );
    return;
  }

  const conn = normalizePgConnectionString(databaseUrl!);
  const pool = new pg.Pool({
    connectionString: conn.connectionString,
    ...(conn.ssl ? { ssl: conn.ssl } : {}),
  });
  try {
    const { snapshot, rowCount } = await buildDataPageIndicatorsSnapshot(pool);
    const outcome = await writeDataPageIndicatorsSnapshot(pool, snapshot);
    const payloadBytes = Buffer.byteLength(JSON.stringify(snapshot), 'utf8');
    console.log(
      JSON.stringify(
        {
          ok: true,
          outcome,
          snapshotName: DATA_PAGE_INDICATOR_SNAPSHOT_NAME,
          rowCount,
          payloadBytes,
          contentHash: snapshot.contentHash,
          generatedAt: snapshot.generatedAt,
        },
        null,
        2,
      ),
    );
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
